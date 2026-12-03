# Video Drop-In Guide (`assets/videos/`)

All video slots in `index.html` automatically detect whether the target `.mp4` file exists in `assets/videos/`.
Before a video file is placed, each slot displays a high-resolution keyframe poster and a subtle drop-in filename badge.
Once you copy the `.mp4` file (H.264 / `yuv420p` recommended) into `assets/videos/` and refresh the page, the placeholder overlay hides automatically and native video playback activates.

| Section | Filename (`assets/videos/...`) | Aspect Ratio | Description |
| :--- | :--- | :--- | :--- |
| **Hero Carousel (1–5)** | `hero_corn_roasting.mp4` | 16:9 | Hero background clip — Real-world corn roasting |
| | `hero_tabletop_tidying.mp4` | 16:9 | Hero background clip — Real-world tabletop tidying |
| | `hero_water_pouring.mp4` | 16:9 | Hero background clip — Real-world water pouring |
| | `hero_libero.mp4` | 16:9 | Hero background clip — LIBERO-10 autonomous rollout |
| | `hero_robocasa.mp4` | 16:9 | Hero background clip — RoboCasa autonomous rollout |
| **Overview** | `overview.mp4` | 16:9 | Main project overview video (with audio) |
| **Method Walkthrough (Fig. 2)** | `repair_corn_vla_fail.mp4` | 16:10 | Corn roasting base $\pi_0$ failed rollout + causal frame $t^\ast$ |
| | `repair_corn_code_policy.mp4` | 16:10 | Synthesized code-policy repair from $t^\ast$ (00:00 → 00:11) |
| **Real-World Autonomous Runs** | `rw_corn_ours_wide.mp4` / `rw_corn_ours_wrist.mp4` | 16:10 / 4:3 | Corn roasting standalone Agentic-Teacher (wide + wrist D435i) |
| | `rw_tidying_ours_wide.mp4` / `rw_tidying_ours_wrist.mp4` | 16:10 / 4:3 | Tabletop tidying standalone Agentic-Teacher (wide + wrist D435i) |
| | `rw_pouring_ours_wide.mp4` / `rw_pouring_ours_wrist.mp4` | 16:10 / 4:3 | Water pouring standalone Agentic-Teacher (wide + wrist D435i) |
| **Real-World Comparisons** | `rw_corn_base.mp4` / `rw_corn_ours.mp4` | 16:10 | Corn roasting: Base $\pi_0$ (30%) vs. Agentic-Teacher (100%) |
| | `rw_tidying_base.mp4` / `rw_tidying_ours.mp4` | 16:10 | Tabletop tidying: Base $\pi_0$ (50%) vs. Agentic-Teacher (100%) |
| | `rw_pouring_base.mp4` / `rw_pouring_ours.mp4` | 16:10 | Water pouring: Base $\pi_0$ (10%) vs. Agentic-Teacher (90%) |
| **Simulation Comparisons** | `sim_libero_base.mp4` / `sim_libero_ours.mp4` | 16:10 | LIBERO-10 `two-moka-stove`: Base $\pi_0$ (24%) vs. Agentic-Teacher (78%) |
| | `sim_metaworld_base.mp4` / `sim_metaworld_ours.mp4` | 16:10 | MetaWorld-10 `reach-v3`: Base $\pi_0$ (40%) vs. Agentic-Teacher (84%) |
| | `sim_robocasa_base.mp4` / `sim_robocasa_ours.mp4` | 16:10 | RoboCasa `CloseToasterOvenDoor`: Base $\pi_0$ (0%) vs. Agentic-Teacher (48%) |
