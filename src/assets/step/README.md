# STEP character poses

Created with the built-in `image_gen` tool from the project's existing Zayd Saudi teacher artwork. The source assets in `src/assets/landing-page/` remain unchanged. These new poses are used only on the public STEP marketing page.

| Asset | Placement | Pose |
| --- | --- | --- |
| `zayd-welcome.png` | Hero | Welcoming wave and open palm |
| `zayd-point-down.png` | Current hero | Both index fingers point down at the practice card; replaces the waving pose in the page |
| `zayd-explain.png` | Tutor introduction | Teaching with an open green book and pen |
| `zayd-study-plan.png` | Learning journey | Reviewing a green tablet with a stylus |
| `zayd-celebrate.png` | Closing CTA | Thumbs-up and hand over heart |

The requested invariants are the original character's face, warm skin tone, white thobe, red-and-white ghutra, black agal and soft 3D illustration style. Each file has its own pose; the website retains the original green STEP palette. PNG alpha transparency is retained.

## Current hero edit

Saved to `src/assets/step/zayd-point-down.png` using the built-in `image_gen` tool. The earlier waving asset remains as the edit reference. The other section poses are unchanged.

Reference: `src/assets/step/zayd-welcome.png`.

Final prompt:

> Edit this exact Zayd 3D Saudi teacher character. Change only his arms/hands pose: BOTH forearms extend gently forward at waist level and BOTH index fingers point clearly DOWNWARD toward a practice card that will sit immediately below him on a website. Relaxed natural elbows, anatomically correct hands, all fingers and hands fully visible, both downward fingertips around lower waist level. The hands should direct attention straight down, not sideways or upward. Preserve the identical recognizable face, brown eyes, eyebrows, beard, skin tone, friendly smile, white thobe, red-and-white ghutra, black agal, original colors and soft 3D material style. Head to mid-thigh framing, full headwear, 5% transparent margin. Genuinely transparent alpha background, no colored haze, no glow, no shadows outside the silhouette, no scenery, no card or text actually drawn in the asset, no props. One character only.

## Final prompts

### Welcome and study-plan assets

References: `src/assets/landing-page/section1.png` and `section5.png`.

Shared prompt:

> Edit the SAME existing Zayd Saudi male 3D cartoon teacher from the two reference images. These images are identity/style references. Preserve his recognizable exact face: same warm brown eyes, thick dark eyebrows, nose, smile, neat short dark beard, warm skin tone, youthful adult proportions. Preserve identical bright white Saudi thobe, red-and-white patterned ghutra and black agal, with the same fabric colors and polished soft 3D rendering. Change only the body pose, hand gestures and specified prop. One character only, isolated PNG on a genuinely transparent alpha background, no background scenery, no text, no logos, no watermark, no gradient backdrop. Frame from head to mid-thigh with all headwear, hands and elbows inside frame, comfortable narrow transparent margin, character fills about 90% of the image height. Lighting and garment colors must match reference, no color cast. Hands anatomically correct.

Welcome suffix:

> Context and new pose: Website hero: welcoming the visitor. Upright, torso slightly turned toward viewer's right, one hand raised with an open palm in a friendly welcoming wave, the other hand relaxed open at waist level. Warm confident smile, looking at visitor. No pointing pose, no objects.

Study-plan suffix:

> Context and new pose: Study journey section: actively reviewing a study plan. Hold a slim dark green tablet/clipboard at waist/chest height in one hand, use the other hand to tap/check the plan with a stylus. Tilt the head very slightly downward toward the tablet but keep the face clearly recognizable in three-quarter view. No text visible on tablet. Calm focused friendly expression.

### Explain and celebrate assets

Reference: `src/assets/landing-page/section1.png`.

Shared prompt prefix:

> Create a new pose of the exact same stylized 3D Saudi Zayd teacher in reference image. Same face identity, same warm skin tone, short dark beard, brown eyes, same immaculate white thobe, black agal and red-white patterned ghutra.

Explain pose:

> Hold an open dark green textbook at chest height in his left hand and a slim teaching pen in the right hand above the book, explaining a lesson. Friendly direct gaze.

Celebrate pose:

> Encouraging celebratory stance: give one thumbs-up at chest height and place the other hand over his heart. Friendly direct gaze. No props.

Shared prompt suffix:

> Isolated transparent-background website character cutout. Flat alpha transparency outside the silhouette, no colored or white glow, no haze, no backdrop, no gradients, no studio background, no visible rectangular boundary. Soft neutral light falling only on the man. Frame head to mid-thigh, include entire headwear and both hands with 5% transparent padding on every side. Match reference style and clothing colors. No text, no watermark. Render one person only.
