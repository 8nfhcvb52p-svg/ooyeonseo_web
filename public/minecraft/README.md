# MineCraft example assets

Vanilla Minecraft Java Edition **1.21.1** resources, obtained from the official Mojang client download. Original game assets belong to Mojang/Microsoft. See `provenance.json` for the version metadata URL, official client URL, SHA-1 verification and extracted paths.

- `textures/item/diamond_sword.png`: the unmodified 16×16 diamond sword sprite.
- `models/item/handheld.json`: the original first-person item display transform.
- `textures/gui/sprites/hud/`: the original hotbar, selected slot, hearts, armor, food, crosshair and experience bar sprites.
- `textures/block/destroy_stage_0.png` through `destroy_stage_9.png`: unmodified block-breaking overlays, used here to deepen the person silhouette’s cracks.

The generated item is reconstructed in `src/minecraft-sword.ts`: textured front/back surfaces and opaque silhouette edges at z = ±1/32. This gives the item its one-pixel thickness instead of displaying a flat image.

Animation research:

- [ItemInHandRenderer method mapping, Java 1.21.1](https://mappings.dev/1.21.1/net/minecraft/client/renderer/ItemInHandRenderer.html): `applyItemArmTransform`, `applyItemArmAttackTransform`, `renderArmWithItem`.
- [Old Animations developer's derivation](https://github.com/lukasbaxter/old-animations#how-the-blockhit-is-derived): swing phase functions and the rotation order. The default swing phases are shared by modern Java versions; this example does not enable legacy sword blocking.
- [Legacy4J's item transform implementation](https://tangled.org/omoso.tngl.sh/legacy4j/blob/7f1259600aaca77e2c5035b850d1a899950b1bc2/src/main/java/wily/legacy/mixin/base/client/ItemInHandRendererMixin.java): nonlinear swing translation and ordering around the hand transforms.
- [OverlayTexture, Java 1.21.1](https://mappings.dev/1.21.1/net/minecraft/client/renderer/texture/OverlayTexture.html): hurt/red versus normal overlay coordinates.

The example uses a six-tick/0.3-second attack and ten-tick/0.5-second red hurt overlay at 20 ticks per second, without effects or enchantments. Right-hand display rotation [0,-90,25], translation [1.13,3.2,1.13]/16 and scale [0.68,0.68,0.68] come directly from `handheld.json`. First-person attack phases use sin(s²π), sin(√sπ), sin(2√sπ), with yaw/roll/pitch contributions −20/−20/−80 degrees and translations −0.4/+0.2/−0.2. The model has a 70-degree first-person field of view.

Camera-specific adaptations: segmentation replaces the game's entity geometry; hits use the fixed center reticle and expire with stale inference. The red tint is clipped to HumanSeg, not applied to the whole camera. Off-center taps steer the swing direction, while the reticle remains the hit-test location. Portrait screens adjust item placement/scale to keep the sword visible. The example does not implement Minecraft world physics, enchantments, third-person knockback or health damage to the camera operator. The displayed hearts represent the segmented target: each confirmed hit removes 4/20 health, and the fifth triggers a fade, smoke and background replacement. `minecraft-background.ts` stores only observed background pixels and uses a push/pull pyramid to interpolate regions never seen behind the person. Reconstruction and segmentation use the same input frame; no image or video is uploaded.
