# AASIST voice authenticity model

`aasist.onnx` is the ONNX export of AASIST from [SpeechAntiSpoofingBenchmarks/AASIST](https://huggingface.co/SpeechAntiSpoofingBenchmarks/AASIST), downloaded from revision `a8efb6c`.

- License: MIT; see [AASIST-LICENSE.txt](AASIST-LICENSE.txt).
- SHA-256: `130e536266b7c537f9a13029e1612a9f392fd1cc827783683b6d1c062a3db5e1`.
- Input: mono float32 waveform at 16 kHz, 64,600 samples per window.
- Output: two class logits; class 1 is bona fide speech.

The checkpoint was trained on ASVspoof 2019 LA. It provides a screening signal and can miss newer synthesis methods or flag unusual real recordings. The model card reports a 43.01% equal error rate on InTheWild, so results outside its training domain require particular caution. A score is not proof of authenticity.
