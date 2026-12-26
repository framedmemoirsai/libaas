// What each stylist reaches for and how they would handle your day. Written from their publicly
// known aesthetic; these are styling notes for the AI, not anything the real person has said.
import type { Mood, Where } from "./brief";
import type { Fabric } from "./types";

export interface Dossier {
  /** Colours they reach for. */
  palette: [string, string][];
  fabrics: Fabric[];
  /** Words in a garment's name or notes that catch their eye. */
  likes: RegExp;
  /** Positive dresses things up, negative dresses them down. */
  dressy: number;
  where: Record<Where, string>;
  mood: Record<Mood, string>;
  day: string;
  night: string;
}

export const DOSSIERS: Record<string, Dossier> = {
  manish: {
    palette: [["Ivory", "#f2ead8"], ["Black", "#17151a"], ["Wine", "#7a1f3d"], ["Champagne", "#d8b26a"], ["Blush", "#e2a9b0"]],
    fabrics: ["silk", "synthetic"], likes: /sequin|embellish|bead|gown|gold|kurta/i, dressy: 0.5,
    where: { Work: "Clean and tonal for work, with one polished detail.", "Casual day": "Easy, but camera-ready: one colour story, head to toe.", Date: "Soft glamour: one piece that catches the light.", Party: "Turn it up with a hero piece and keep the rest quiet.", Wedding: "Full couture mood: shine, fall and a long line.", Travel: "Comfortable layers in one tone, so photos still work." },
    mood: { Relaxed: "Keep the silhouette easy and the palette tonal.", Confident: "A sharp line and one strong colour.", Romantic: "Soft fall, warm tones, a little shimmer.", Bold: "Let one piece be loud and give it room.", Elegant: "Long, clean and rich; nothing competing." },
    day: "By daylight, keep the shine small.", night: "At night, let it catch the light.",
  },
  sabyasachi: {
    palette: [["Oxblood", "#5b1a1f"], ["Maroon", "#6e2a2a"], ["Emerald", "#1e5b45"], ["Ink", "#1f2340"], ["Antique gold", "#b08a4a"]],
    fabrics: ["khadi", "silk", "cotton", "wool"], likes: /kurta|print|block|embroider|velvet|maroon/i, dressy: 0.25,
    where: { Work: "Quiet character: a printed or deep-toned piece, plainly worn.", "Casual day": "Something with soul, worn a little undone.", Date: "Deep colour and texture, nothing that tries too hard.", Party: "Old-world richness over flash.", Wedding: "Heritage first: the richest cloth you own.", Travel: "Cloth that creases well and still looks like you." },
    mood: { Relaxed: "Loose, lived-in and warm in colour.", Confident: "Wear the deepest colour you have.", Romantic: "Layer texture and let it feel inherited.", Bold: "Strong colour, worn without apology.", Elegant: "Restraint, patina and one fine detail." },
    day: "Daylight suits handloom and print.", night: "After dark, go deeper in colour.",
  },
  abusandeep: {
    palette: [["Ivory", "#f4efe2"], ["Gold", "#c9a24a"], ["Emerald", "#1f6b4f"], ["Ruby", "#8e1b34"], ["Royal blue", "#1f3a78"]],
    fabrics: ["silk", "synthetic"], likes: /gown|bead|embroider|mirror|embellish|zardozi|chikan/i, dressy: 1,
    where: { Work: "We would keep one regal touch and let tailoring do the rest.", "Casual day": "Even an easy day deserves one lovely piece.", Date: "A little grandeur, worn lightly.", Party: "Make an entrance: craft and colour.", Wedding: "The grandest thing you own, with nothing to distract from it.", Travel: "Ivory and ease, with a single jewel tone." },
    mood: { Relaxed: "Ease in the shape, richness in the cloth.", Confident: "A jewel tone from shoulder to hem.", Romantic: "Sweeping lengths and soft shine.", Bold: "Grandeur is the point today.", Elegant: "Ivory or deep jewel, finely worked." },
    day: "By day, one worked piece is plenty.", night: "Night is made for embellishment.",
  },
  tarun: {
    palette: [["Ivory", "#efe8da"], ["Sand", "#cdb99a"], ["Sage", "#a9b8a0"], ["Dusty rose", "#c79a95"], ["Silver", "#b9bcc2"]],
    fabrics: ["silk", "linen", "cotton"], likes: /drape|kurta|gown|layer|flow/i, dressy: 0,
    where: { Work: "Structure above, ease below.", "Casual day": "One fluid piece and room to breathe.", Date: "Let a soft drape do the talking.", Party: "A long, liquid line beats heavy shine.", Wedding: "Drape and craft, light enough to move in.", Travel: "Breathable, fluid and hard to crumple." },
    mood: { Relaxed: "Loose lines and pale tones.", Confident: "A precise shoulder and a clean fall.", Romantic: "Movement: something that sways.", Bold: "Make the shape bold, not the colour.", Elegant: "Tonal, fluid and unforced." },
    day: "In daytime heat, go light in weight and colour.", night: "At night, let the drape fall long.",
  },
  rahul: {
    palette: [["Moss", "#5d7350"], ["Sky", "#9fbdd6"], ["Ivory", "#f0ead9"], ["Terracotta", "#b8694a"], ["Indigo", "#2e3a6e"]],
    fabrics: ["cotton", "silk", "khadi"], likes: /embroider|floral|print|bead/i, dressy: 0,
    where: { Work: "One finely detailed piece with a plain partner.", "Casual day": "Natural colour and an unhurried shape.", Date: "Something with detail worth leaning in for.", Party: "Let the handwork be the sparkle.", Wedding: "The most intricate piece you own, kept uncluttered.", Travel: "Light, natural and easy to re-wear." },
    mood: { Relaxed: "Airy shapes in grown, natural colour.", Confident: "Let the craft carry you.", Romantic: "Fine detail and a gentle fall.", Bold: "One vivid natural tone.", Elegant: "Quiet, detailed and considered." },
    day: "Daylight shows the handwork best.", night: "At night, keep the ground dark so detail glows.",
  },
  anaita: {
    palette: [["Black", "#141416"], ["Denim", "#3f5f8a"], ["White", "#f5f3ee"], ["Red", "#b3242c"], ["Olive", "#5d6040"]],
    fabrics: ["denim", "leather", "cotton"], likes: /jeans|denim|shirt|ripped|boot|heel/i, dressy: -0.5,
    where: { Work: "Sharp on top, denim below if the office allows.", "Casual day": "Great jeans, an interesting top, done.", Date: "Cross something dressy with something undone.", Party: "Unexpected pairing and a strong shoe.", Wedding: "Make it yours: one surprise in a traditional look.", Travel: "Relaxed proportions you can style up fast." },
    mood: { Relaxed: "Oversized with something fitted.", Confident: "Proportion and a heel.", Romantic: "Soft top, tough bottom.", Bold: "Clash a little, on purpose.", Elegant: "Monochrome with one edge." },
    day: "By day, keep it crisp.", night: "After dark, add the heel.",
  },
  rhea: {
    palette: [["Fuchsia", "#c2337a"], ["Ivory", "#f3ecdf"], ["Marigold", "#e7a531"], ["Blue", "#4a6fb0"], ["Cocoa", "#6b4632"]],
    fabrics: ["cotton", "silk", "denim"], likes: /shirt|jeans|kurta|print|wide|drawstring/i, dressy: -0.25,
    where: { Work: "Smart, with one playful twist.", "Casual day": "Easy pieces that look like you're having fun.", Date: "Relaxed glam: effortless, not arranged.", Party: "Loosen up the dressiest thing with something casual.", Wedding: "Tradition, worn your own way.", Travel: "Comfy, cute and repeatable." },
    mood: { Relaxed: "Roll, tuck and breathe.", Confident: "A clean tuck and good shoes.", Romantic: "Warm colour and a soft shape.", Bold: "Colour first, rules later.", Elegant: "Simple lines with a fresh touch." },
    day: "Daytime likes it light and playful.", night: "At night, add one glam note.",
  },
};
