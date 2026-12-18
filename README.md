# Rusted Humanoid Robot — Concept Art & Interactive 3D Render

A static gallery showcase presenting character concept art of a humanoid industrial robot left abandoned to rust for years, paired with an interactive real-time Three.js 3D rendering and articulated walking animation.

- **Live Site (GitHub Pages):** https://normandra.github.io/rusted-robot-concept/

## Features

- **Interactive 3D WebGL Model (`assets/rusted-robot.glb` + `viewer3d.js`):** Built and rigged in headless Blender with two-layer solidified/beveled armor over a recessed inner endo-skeleton, hollow Boolean chest & thigh breaches, 3D dried moss tufts, local **Depth Anything V2** relief displacement, mild albedo delighting, and a baked `2048×2048` tri-planar PBR + Cycles raytraced `aoMap` texture atlas (`BaseColor`, `ORM`, `Normal`, `Emissive`).
- **Skeletal Walking, Idle & Concept Pose Animation:** Embedded glTF skeletal animation clips (`Walk`, `Idle`, `ConceptPose`) with smooth `THREE.AnimationMixer` crossfades, `Pause` / `Play`, `0.5×` / `1×` / `1.5×` speed, `Turntable`, and `Reset View`.
- **2D Concept Art Reference:** High-resolution turnaround plate (`./assets/rusted-robot.jpg`) with zoomable lightbox viewer and direct JPEG download.

![Rusted humanoid robot character concept art](./assets/rusted-robot.jpg)
