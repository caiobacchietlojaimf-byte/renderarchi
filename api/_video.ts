// Prompt do vídeo realista: a imagem do render vira um plano de filme.
// A VideoAPI recusa mais de 5.000 caracteres, contando o movimento e as observações.
const PROMPT = [
  'Animate this exact image into real architectural footage, as if a cinematographer had filmed this very place with a cinema camera on a motorized slider. The first frame is this image, unchanged. It must be impossible to tell apart from a real recording. The architect approved every shape, color, material and object: this is not a redesign and not a new scene.',
  'GEOMETRY: the building and the room are rigid. Walls, slabs, roofs, openings, mullions, railings, stairs, decks, paving and pools keep their exact shape and proportions while the viewpoint shifts, with correct parallax. Slats, tiles and joints keep their direction, spacing and count. Straight lines stay straight. Nothing bends, breathes, melts, slides, grows or changes size.',
  'OBJECTS: same inventory, count, position, size and shape during the whole shot: furniture, lamps, cushions, rugs, shelves and what is on them, artwork, plants, vehicles. Add nothing, remove nothing, replace nothing. What leaves the frame and comes back is the same as before.',
  'NEWLY REVEALED AREAS: when the camera uncovers something the image does not show, continue the same surfaces plainly: the same wall, floor, ceiling, lawn or sky, empty. Never invent rooms, doors, windows, furniture, buildings, hedges, trees, paths or water there.',
  'COLORS AND MATERIALS: every surface keeps its hue, saturation, lightness, pattern, grain direction and scale from the image. Whites stay white, each small part keeps its own color. Textures stay glued to their surfaces: they never swim, crawl or change between frames. Glass keeps its tint; reflections show only things that exist in this scene and slide correctly as the camera moves.',
  'LIGHT: same time of day, sun direction, sky and lamps as in the image. Exposure, white balance and color grade stay constant from the first frame to the last. No flicker, no shimmer, no light turning on or off, no time-lapse.',
  'LIFE: only subtle natural motion from things already in the image: leaves and grass in a light breeze, soft ripples and reflections on existing water, curtains barely swaying, existing flames flickering. Clouds almost still. People already in the image move slightly and naturally, same body and clothes. Never add people, animals, vehicles, birds, smoke, rain or falling leaves.',
  'QUALITY: one continuous shot, no cuts, no transitions, no speed changes, no shake. Fine detail as sharp as the image, natural motion blur only. No morphing, ghosting, popping detail or warped edges, even on thin slats, railings and foliage. No text, logo or watermark. Sound: quiet natural ambience only, no music, no voice.',
  'CAMERA: ',
].join('\n')

const MOTIONS: Record<string, string> = {
  avanco: 'a very slow, perfectly smooth dolly forward along the viewing direction, at constant speed, covering only a short distance. The camera stays level: no tilt, no roll, no zoom.',
  lateral: 'a very slow, perfectly smooth sideways slide to the right, at constant speed, covering only a short distance, with the camera still facing the same direction. Near objects pass faster than far ones. No rotation, no tilt, no zoom.',
  orbita: 'a very slow, perfectly smooth arc of only a few degrees to the right around the center of the scene, at constant speed, keeping the main subject centered and the horizon level. No tilt, no zoom.',
  parada: 'locked on a tripod, completely still: no pan, no tilt, no zoom, no drift. Only the subtle natural motion described above happens.',
}

export const isMotion = (value: unknown): value is string => typeof value === 'string' && Object.hasOwn(MOTIONS, value)

// O gerador às vezes recusa o texto completo para certas imagens; este, mais curto, costuma passar.
const SIMPLE = 'Cinematic architectural film starting exactly from this frame. The architecture, furniture, objects, materials, colors and lighting stay perfectly rigid and unchanged for the whole shot; nothing is added, removed or redesigned, and newly revealed areas simply continue the same surfaces. Only subtle natural motion of what is already there: leaves, water, curtains. One continuous shot, no cuts, no shake, no text. Photorealistic, quiet ambient sound. Camera: '

export const buildVideoPrompt = (motion: string, notes: string, simple = false) =>
  `${simple ? SIMPLE : PROMPT}${MOTIONS[motion]}${notes ? `\nNotes from the architect (may be in Portuguese). Apply only what they ask, all else stays locked: ${notes}` : ''}`
