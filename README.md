# Agentic-Teacher: An Agentic Data Engine for Failure-Driven VLA Post-Training

<p align="left">
  <a href="https://zlockewtg.github.io/Agentic-Teacher/">
    <img src="https://img.shields.io/badge/Project%20Page-Agentic--Teacher-7D63A8?style=for-the-badge" alt="Project Page" />
  </a>
  <a href="https://arxiv.org/abs/2611.17394">
    <img src="https://img.shields.io/badge/arXiv-2611.17394-B31B1B?style=for-the-badge" alt="arXiv Paper" />
  </a>
</p>

**Project Page:** https://zlockewtg.github.io/Agentic-Teacher/  
**Paper:** https://arxiv.org/abs/2611.17394

**Authors:** Gongyue Teng¹\*, Yuqing Xie¹\*, Yixian Zhang¹, Feng Gao², Shu'ang Yu¹˒³, Wenhao Tang¹, Jiaji Rao², Sukai Wang⁴, Guanghui Ren⁴, Ya Zhang¹, Maoqing Yao⁴, Yu Wang¹, Chao Yu¹†, Xinlei Chen¹†  
¹Tsinghua University · ²Striding AI · ³Shanghai AI Laboratory · ⁴AGIBot · \*Equal contribution · †Corresponding authors

---

## Overview

**Agentic-Teacher** is an autonomous failure-driven data engine that automates corrective expert construction for vision-language-action (VLA) post-training without per-intervention human action input. Given a VLA checkpoint and configured perception and control tools, coding agents analyze failed rollouts, localize causal failure states, iteratively synthesize and validate closed-loop code-policy experts through execution feedback, and adapt their trajectories via temporally correlated action noise, gripper-preserving idle-frame removal, and frozen-model flow matching loss filtering. The curated demonstrations are combined with successful VLA rollouts to post-train a standalone VLA policy that executes independently at test time.

## Headline Results (Standalone π₀)

| Benchmark / Domain | Base π₀ | RFT | Full Code-Policy | **Agentic-Teacher** |
| :--- | :---: | :---: | :---: | :---: |
| **LIBERO-10** (10 tasks) | 79.4% | 81.4% | 76.0% | **89.8%** (+10.4) |
| **MetaWorld-10** (10 tasks) | 80.4% | 85.2% | 86.2% | **90.6%** (+10.2) |
| **RoboCasa** (3 tasks) | 0.0% | 0.0% | 30.0% | **30.0%** (+30.0) |
| **Real-World · Corn roasting** | 30% (6/20) | — | — | **100%** (20/20) |
| **Real-World · Tabletop tidying** | 50% (10/20) | — | — | **100%** (20/20) |
| **Real-World · Water pouring** | 10% (2/20) | — | — | **90%** (18/20) |

## BibTeX

```bibtex
@misc{teng2026agenticteacher,
  title         = {Agentic-Teacher: An Agentic Data Engine for Failure-Driven VLA Post-Training},
  author        = {Gongyue Teng and Yuqing Xie and Yixian Zhang and Feng Gao and
                   Shu'ang Yu and Wenhao Tang and Jiaji Rao and Sukai Wang and Guanghui Ren and
                   Ya Zhang and Maoqing Yao and Yu Wang and Chao Yu and Xinlei Chen},
  year          = {2026},
  eprint        = {2611.17394},
  archivePrefix = {arXiv},
  primaryClass  = {cs.RO},
  url           = {https://arxiv.org/abs/2611.17394}
}
```
