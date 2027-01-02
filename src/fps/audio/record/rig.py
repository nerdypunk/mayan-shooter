"""The guitar rig, measured from real gear and kept in rig.npz.

Head: a Marshall JVM 410H at full gain, learned from the recordings of its input and speaker output in
"Marshall JVM 410H Dataset" (Miklanek, Wright, Valimaki, Schimmel, CC BY 4.0) by a small WaveNet.
Speakers and microphones: a Mesa 4x12 with Celestion V30s through an SM57, a ribbon and a room microphone, from the
direct and miked tracks of the same notes in "EG-IPT" (Fiorini, Brochec, Borg, Pasini, CC BY 4.0).

`python rig.py` measures both again (needs PyTorch, about an hour on four cores). Rendering only needs rig.npz.
"""

import sys
from functools import lru_cache
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy import signal

from takes import LIBS, RATE, resample

FILE = Path(__file__).with_name("rig.npz")
HEAD_RATE = 44100
DILATIONS = [2**k for k in range(10)]
CHANNELS = (12, 8)
REACH = 2 * len(CHANNELS) * sum(DILATIONS)


@lru_cache(None)
def parts():
    with np.load(FILE) as f:
        return {k: f[k].astype("float32") for k in f}


def head(x):
    """A direct guitar at 44.1 kHz through the JVM. The loop's end is played first, so the seam is seamless."""
    x = np.concatenate([x[-REACH:], x]).astype("float32")
    out = [_wave(x[max(0, i - REACH) : i + (1 << 18)]) for i in range(REACH, len(x), 1 << 18)]
    return np.concatenate(out)


def _wave(x):
    w = parts()
    size = len(x) - REACH
    dry = x[None]
    h, sent = dry, 0
    for b in range(len(CHANNELS)):
        h = w[f"{b}.in"] @ h + w[f"{b}.in_bias"]
        for k, d in enumerate(DILATIONS):
            n = h.shape[1] - 2 * d
            y = sum(w[f"{b}.{k}.conv"][:, :, j] @ h[:, j * d : j * d + n] for j in range(3))
            y = np.tanh(y + w[f"{b}.{k}.conv_bias"] + w[f"{b}.{k}.dry"] @ dry[:, -n:])
            h = h[:, -n:] + w[f"{b}.{k}.out"] @ y + w[f"{b}.{k}.out_bias"]
            sent = sent + y[:, -size:]
        sent = w[f"{b}.head"] @ sent + w[f"{b}.head_bias"]
    return sent[0]


def speaker(x, close=0.7):
    """The head's output at 48 kHz in front of the cabinet: `close` is the SM57's share, the rest is the ribbon's."""
    w = parts()
    return around(x, close * w["dyn"] + (1 - close) * w["rib"])


def room(x):
    return around(x, parts()["room"])


def around(x, ir):
    """Convolution over the loop: the tail of the last bar lands on the first."""
    n = x.shape[-1]
    return np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(ir, n), n).astype("float32")


def measure_speakers():
    size = 1 << 17
    out = {}
    for mic, sec in (("dyn", 0.06), ("rib", 0.06), ("room", 0.4)):
        cross = power = 0
        for technique in ("snap-pizz", "scratch", "palmstrike", "staccato"):
            for path in sorted((LIBS / "EG-IPT/HB-bridge/DI" / technique).glob("*.wav")):
                x, fs = sf.read(path)
                y, _ = sf.read(str(path).replace("/DI/", f"/{mic}/").replace("_DI.", f"_{mic}."))
                for a in range(0, max(1, len(x) - size // 2), size // 2):
                    p, q = (np.fft.rfft(s[a : a + size // 2], size) for s in (x, y))
                    weight = 1 / (np.sum(np.abs(p) ** 2) + 1e-6)
                    cross = cross + weight * np.conj(p) * q
                    power = power + weight * np.abs(p) ** 2
        ir = np.fft.irfft(cross / (power + 1e-9 * power.max()))
        ir = resample(np.roll(ir, 400), fs, RATE)
        on = int(np.argmax(np.abs(ir) > 0.15 * np.abs(ir).max())) - 10
        ir = ir[on : on + int(sec * RATE)]
        ir = signal.sosfilt(signal.butter(4, 9500, fs=RATE, output="sos"), ir)
        fall = np.ones(len(ir))
        half = len(ir) // 2
        fall[half:] = np.cos(np.linspace(0, np.pi / 2, len(ir) - half)) ** 2
        ir = ir * fall
        power = np.abs(np.fft.rfft(ir, 1 << 15))[200:4000]
        out[mic] = (ir / np.sqrt(np.mean(power**2))).astype("float32")
    return out


def learn_head(minutes):
    import time

    import torch
    from torch.nn import functional as F

    torch.manual_seed(1)
    take = str(LIBS / "jvm/B5_M5_T5_G10-{}.wav")
    (x, fs), (y, _) = (sf.read(take.format(side), dtype="float32") for side in ("input", "speakerout"))
    assert fs == HEAD_RATE
    x, y = torch.tensor(x), torch.tensor(y)
    w, last = {}, 1
    for b, c in enumerate(CHANNELS):
        shapes = {f"{b}.in": (c, last, 1)}
        for k in range(len(DILATIONS)):
            shapes |= {f"{b}.{k}.conv": (c, c, 3), f"{b}.{k}.dry": (c, 1, 1), f"{b}.{k}.out": (c, c, 1)}
        shapes[f"{b}.head"] = ([*CHANNELS, 1][b + 1], c, 1)
        for name, shape in shapes.items():
            layer = torch.nn.Conv1d(shape[1], shape[0], shape[2])
            w[name] = layer.weight
            if not name.endswith("dry"):
                w[name + "_bias"] = layer.bias
        last = c

    def net(x):
        h, sent, size = x, 0, x.shape[-1] - REACH
        for b in range(len(CHANNELS)):
            h = F.conv1d(h, w[f"{b}.in"], w[f"{b}.in_bias"])
            for k, d in enumerate(DILATIONS):
                s = F.conv1d(h, w[f"{b}.{k}.conv"], w[f"{b}.{k}.conv_bias"], dilation=d)
                n = s.shape[-1]
                s = torch.tanh(s + F.conv1d(x[..., -n:], w[f"{b}.{k}.dry"]))
                h = h[..., -n:] + F.conv1d(s, w[f"{b}.{k}.out"], w[f"{b}.{k}.out_bias"])
                sent = sent + s[..., -size:]
            sent = F.conv1d(sent, w[f"{b}.head"], w[f"{b}.head_bias"])
        return sent

    edge = torch.tensor([[[-0.85, 1.0]]])

    def miss(a, b):
        total = sum(((p - q) ** 2).mean() / ((q**2).mean() + 1e-6) for p, q in ((a, b), (F.conv1d(a, edge), F.conv1d(b, edge))))
        for n in (256, 1024):
            p, q = (torch.stft(s[:, 0], n, n // 4, window=torch.hann_window(n), return_complex=True).abs() + 1e-5 for s in (a, b))
            total = total + 0.15 * ((p - q).norm() / q.norm() + 0.5 * (p.log() - q.log()).abs().mean())
        return total

    opt = torch.optim.Adam(w.values(), 4e-3)
    rng = np.random.default_rng(0)
    start, step, size = time.time(), 0, 8192
    while (done := (time.time() - start) / (minutes * 60)) < 1:
        for group in opt.param_groups:
            group["lr"] = 2e-3 * (1 + np.cos(np.pi * done)) + 2e-5
        at = rng.integers(0, 330 * fs - size - REACH, 12)
        loss = miss(
            net(torch.stack([x[i : i + size + REACH] for i in at])[:, None]),
            torch.stack([y[i + REACH : i + REACH + size] for i in at])[:, None],
        )
        opt.zero_grad()
        loss.backward()
        torch.nn.utils.clip_grad_norm_(w.values(), 1.0)
        opt.step()
        step += 1
        if step % 500 == 0:
            with torch.no_grad():  # seconds 335-345 were never trained on
                a = 335 * fs
                q = y[a + REACH : a + REACH + 10 * fs]
                p = net(x[a : a + REACH + 10 * fs][None, None])[0, 0]
            print(step, "error on unheard playing", round(float(((p - q) ** 2).sum() / (q**2).sum()), 4), flush=True)
    return {k: (v[..., 0] if v.ndim == 3 and v.shape[2] == 1 else v[:, None] if v.ndim == 1 else v).detach().numpy() for k, v in w.items()}


if __name__ == "__main__":
    np.savez_compressed(FILE, **learn_head(float(sys.argv[1]) if len(sys.argv) > 1 else 55), **measure_speakers())
