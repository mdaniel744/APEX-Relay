import { leaves, seed, type Product } from "./catalog";

export type ProductContent = {
  title: string;
  metaTitle: string;
  metaDescription: string;
  description: string;
  highlights: string[];
  tags: string[];
  imageAlt: string;
  imageTitle: string;
  related: string[];
  guide: string;
};

type Copy = {
  detail: string;
  snippet: string;
  body: string;
  highlights: string[];
  tags: string[];
  photo: string;
  related: string[];
};

// The catalog description is the introductory paragraph. These notes appear
// below it, and the snippet can stand alone in search results.
const copy: Record<string, Copy> = {
  "v1-sol": {
    detail: "with Copper Mirror Visor",
    snippet:
      "Compare the Vector V1 Sol full-face racing helmet in white and orange with its copper mirror visor, V1 replacement shields and cheek pad options.",
    body: "The Sol and Club share the V1 pivot, so you can compare a copper mirror finish with the Club smoke tint on the same hardware. If you’re ordering spare cheek pads, check the thickness marked on your current pair as well as your helmet size.",
    highlights: [
      "White shell with orange trim",
      "Copper mirror shield",
      "V1 pivots and cheek pads",
    ],
    tags: ["Auto racing", "Full-face helmets", "V1", "Mirror visors"],
    photo: "in white with thin orange stripes and a copper mirror visor",
    related: ["sol-mirror", "smoke", "pads-0", "v1-club"],
  },
  "v2-carbon": {
    detail: "with Blue Mirror Visor",
    snippet:
      "Explore the Vector V2 Carbon full-face race helmet with a blue mirror visor. Find the matching V2 Ocean shield and compare cheek pad thicknesses.",
    body: "The V2 has its own set of replacement parts. Look for the Ocean Blue shield if you want to keep the original mirror finish. For the interior, select the V2 cheek pad set and match the thickness to the insert you’re replacing.",
    highlights: [
      "Dark woven finish",
      "Blue mirror shield",
      "Second-generation V2 hinge",
    ],
    tags: ["Auto racing", "Full-face helmets", "V2", "Mirror visors"],
    photo: "with a dark woven shell and reflective blue visor",
    related: ["ocean", "pads-1", "v1-sol", "v1-club"],
  },
  "v1-club": {
    detail: "in White with Smoke Visor",
    snippet:
      "See the white Vector V1 Club full-face auto racing helmet with a smoke visor. Compare V1 tints and find matching cheek pads for your helmet.",
    body: "If you’re choosing between the Club and Sol, start with your preferred shield finish. The Club keeps the white shell plain and pairs it with a neutral tint. Both models use the same V1 shield fitting, including the copper mirror option.",
    highlights: ["Plain white finish", "Smoke visor", "Shared V1 pivot"],
    tags: ["Auto racing", "Full-face helmets", "V1", "Tinted visors"],
    photo: "in plain white with a dark smoke visor",
    related: ["smoke", "pads-0", "sol-mirror", "v1-sol"],
  },
  jet: {
    detail: "in White with Short Peak",
    snippet:
      "Review the Vector Jet open-face auto racing helmet in white, with a short peak, deep ear cups and J1 fitting. Compare helmet sizes in centimeters.",
    body: "The Jet’s short peak sits above an open front. If you use a separate microphone or earpieces, bring them to a fitting to check how they sit inside the deep ear cups. The J1 code identifies the Jet when you’re comparing inserts.",
    highlights: ["Short brow peak", "Deep ear cups", "J1 fitting"],
    tags: ["Auto racing", "Open-face helmets", "White"],
    photo: "in white with a short peak above the open face",
    related: ["tour", "rally", "v1-club"],
  },
  tour: {
    detail: "in Gloss Black with J2 Insert",
    snippet:
      "Compare the gloss black Vector Tour open-face helmet with a compact peak, padded ear surround and J2 insert. Check fit by head circumference.",
    body: "The Tour places a compact peak over the brow and padding around each ear. When comparing the Tour and Jet, note the insert code as well as the shell color. The Tour takes the J2 insert, while the white Jet carries the J1 code.",
    highlights: ["Gloss black shell", "Padded ear surround", "J2 insert"],
    tags: ["Auto racing", "Open-face helmets", "Black"],
    photo: "in gloss black with a compact brow peak",
    related: ["jet", "rally", "v2-carbon"],
  },
  rally: {
    detail: "with Red Open-Face Shell",
    snippet:
      "Find the red Vector Rally open-face intercom helmet with a boom position for stage communication. Check the J3 fit and your car’s intercom connection.",
    body: "For a driver and co-driver setup, identify the intercom in the car before choosing helmet audio. The J3 code describes the helmet fitting. You’ll also need the connector details for the amplifier and lead to confirm the microphone setup.",
    highlights: [
      "Red open-face shell",
      "Boom microphone position",
      "J3 fitting",
    ],
    tags: ["Auto racing", "Open-face helmets", "Rally", "Helmet audio"],
    photo: "with a red open shell and a boom microphone",
    related: ["jet", "tour", "mic-0"],
  },
  "k-blue": {
    detail: "with Blue and White Graphics",
    snippet:
      "Choose a helmet size for the Vector K1 Circuit karting helmet in blue and white. See its dark shield and compare replacement K1 cheek pad options.",
    body: "Look for the K1 code when shopping for spare pads for the Circuit. The helmet size is listed in centimeters, while the cheek pad thickness is listed in millimeters. Keep both measurements handy when putting together a spare set.",
    highlights: [
      "Blue and white graphics",
      "Dark shield",
      "K1 cheek pad fitting",
    ],
    tags: ["Karting", "Kart helmets", "K1", "Tinted visors"],
    photo: "with blue and white stripes around a dark shield",
    related: ["pads-2", "k-club", "k-lime", "kart-g"],
  },
  "k-lime": {
    detail: "in Neon Lime and Black",
    snippet:
      "See the Vector K2 Sprint kart helmet in neon lime and black with a tinted visor. Compare kart helmet sizes and identify the K2 shield hardware.",
    body: "The Sprint is the lime and black option in the kart helmet range. Its K2 hardware is the key detail to record if you’re assembling a parts kit. Check the visor fitting and your series’ tint rules before ordering a spare.",
    highlights: ["Neon lime finish", "Tinted shield", "K2 hardware"],
    tags: ["Karting", "Kart helmets", "Tinted visors"],
    photo: "in neon lime and black with a tinted shield",
    related: ["k-blue", "k-club", "kart-g", "kart-b"],
  },
  "k-club": {
    detail: "in White with K3 Fitting",
    snippet:
      "Compare sizes for the white Vector K3 Club kart racing helmet. Identify the kart-specific K3 shield fitting before selecting a replacement visor.",
    body: "Two white Club helmets appear in the Vector range. The karting model carries the K3 code and has its own shield fitting. If you’re replacing an existing Club, check the label inside the helmet before choosing your size or ordering parts.",
    highlights: [
      "Plain white shell",
      "K3 shield fitting",
      "Kart-specific sizing",
    ],
    tags: ["Karting", "Kart helmets", "White"],
    photo: "with a plain white shell and dark visor",
    related: ["k-blue", "k-lime", "kart-s"],
  },
  "sol-mirror": {
    detail: "for V1 Sol and Club Helmets",
    snippet:
      "Match the Vector Sol copper mirror replacement visor to a V1 Sol or Club helmet. Compare the copper mirror finish with the neutral V1 smoke shield.",
    body: "Choose this shield to keep the original look of the Sol or bring the same copper finish to a V1 Club. If your helmet label reads V2, the Ocean Blue shield has the corresponding second-generation pivot cutouts.",
    highlights: ["Copper mirror finish", "V1 hinge", "Sol and Club models"],
    tags: ["Helmet visors", "Mirror visors", "V1", "Helmet parts"],
    photo: "with a curved copper mirror surface and side pivot openings",
    related: ["v1-sol", "v1-club", "smoke", "pads-0"],
  },
  smoke: {
    detail: "for V1 Sol and Club Helmets",
    snippet:
      "Find the Vector Club smoke replacement visor for a V1 Club or Sol full-face helmet. Compare the neutral tint with the copper mirror shield option.",
    body: "The smoke finish matches the original shield on the white V1 Club. It also gives Sol owners a neutral option alongside the copper mirror visor. Check for the V1 code if you own a Club, since the karting model uses a K3 fitting.",
    highlights: ["Neutral smoke tint", "V1 pivot", "Club and Sol models"],
    tags: ["Helmet visors", "Tinted visors", "V1", "Helmet parts"],
    photo: "with a curved smoke-tinted surface",
    related: ["v1-club", "v1-sol", "sol-mirror", "pads-0"],
  },
  ocean: {
    detail: "for V2 Carbon Helmets",
    snippet:
      "Replace the visor on a Vector V2 Carbon race helmet with the Ocean Blue mirror shield. Check the second-generation pivot cutouts against your helmet.",
    body: "The Ocean Blue shield repeats the blue mirror finish of the V2 Carbon. Use the code at the pivot to identify the correct generation, especially if you keep V1 and V2 shells in the same kit.",
    highlights: ["Blue mirror finish", "V2 pivot cutouts", "For the V2 Carbon"],
    tags: ["Helmet visors", "Mirror visors", "V2", "Helmet parts"],
    photo: "with a reflective blue surface and V2 pivot cutouts",
    related: ["v2-carbon", "pads-1"],
  },
  "pads-0": {
    detail: "for Sol and Club Race Helmets",
    snippet:
      "Find black Vector V1 replacement cheek pads for Sol and Club helmets. Choose the left and right pair by the thickness of your original liner inserts.",
    body: "Sol and Club owners can use the same V1 pad family. Look for a millimeter marking on the original pads, then choose the pair with the corresponding thickness. A helmet fitter can help if you’re considering a change in fit.",
    highlights: [
      "Left and right inserts",
      "Black finish",
      "For V1 Sol and Club liners",
    ],
    tags: ["Helmet parts", "Cheek pads", "V1", "Auto racing"],
    photo: "showing the pair of black V1 liner inserts",
    related: ["v1-sol", "v1-club", "sol-mirror", "smoke"],
  },
  "pads-1": {
    detail: "for the V2 Carbon Race Helmet",
    snippet:
      "Select replacement cheek pads for the Vector V2 Carbon race helmet. The black V2 set includes a left and right insert in your chosen thickness.",
    body: "A spare set for the V2 Carbon starts with the liner code and the thickness of the original inserts. The number on your helmet size label describes head circumference, so check the insert itself for the pad measurement.",
    highlights: [
      "Pair of black inserts",
      "V2 liner fitting",
      "Thickness in millimeters",
    ],
    tags: ["Helmet parts", "Cheek pads", "V2", "Auto racing"],
    photo: "showing left and right black inserts for the V2 liner",
    related: ["v2-carbon", "ocean"],
  },
  "pads-2": {
    detail: "for the Circuit Kart Helmet",
    snippet:
      "Match a pair of black Vector K1 cheek pads to the Circuit kart racing helmet. Choose the replacement inserts by liner code and pad thickness.",
    body: "This pair belongs to the blue and white K1 Circuit kart helmet. Check the code on the liner when ordering for a team with several kart models, then match the millimeter marking on the pads you plan to replace.",
    highlights: [
      "Two black cheek pads",
      "K1 kart liner",
      "Thickness in millimeters",
    ],
    tags: ["Helmet parts", "Cheek pads", "K1", "Karting"],
    photo: "with two black cheek inserts for the Circuit kart liner",
    related: ["k-blue", "kart-g", "kart-b"],
  },
  sprint: {
    detail: "in Black and Orange",
    snippet:
      "Explore the black and orange Pitline Sprint One racing suit with a one-piece cut and adjustable waist belt. Compare sizing or build the full Sprint driver set.",
    body: "The orange panels run from the shoulders down the sides of the legs. When comparing sizes, check how the suit sits at the waist with your arms out in a driving position. The same suit anchors the Sprint set with Grip RS gloves and Shift shoes.",
    highlights: [
      "One-piece cut",
      "Contrasting orange side panels",
      "Adjustable waist belt",
    ],
    tags: ["Auto racing", "Racing suits", "Driver gear", "Black and orange"],
    photo: "with orange side panels, white piping and a black waist belt",
    related: ["grip", "shift", "under-0", "set-0"],
  },
  pace: {
    detail: "in Red with Waist Belt",
    snippet:
      "Check Pitline Pace GT red racing suit sizes. See the quilted body, contrasting shoulders and wraparound belt, or pair it with gloves and shoes in the Pace set.",
    body: "The shoulder panels and wraparound belt break up the red quilting across the torso. Sit with your driving layers on to check shoulder reach and belt position together. The Pace driver set pairs this suit with Vector Gold gloves and Heel Curve shoes.",
    highlights: [
      "Red quilting",
      "Contrast shoulder panels",
      "Wraparound waist belt",
    ],
    tags: ["Auto racing", "Racing suits", "Quilted suits", "Driver gear"],
    photo: "in red with contrasting shoulders, quilting and a wraparound belt",
    related: ["vector", "heel", "under-1", "set-1"],
  },
  chicane: {
    detail: "in Blue with White Trim",
    snippet:
      "See the Pitline Chicane blue racing suit with a quilted body and white shoulder trim. Check torso and inseam measurements or choose the Chicane driver set.",
    body: "A narrow white line across the shoulders sets off the blue quilting. For a useful size comparison, measure a suit you already drive in through the torso and inside leg. Check cuff position with your usual gloves and shoes on.",
    highlights: [
      "Blue quilted body",
      "White shoulder trim",
      "Available in the Chicane set",
    ],
    tags: ["Auto racing", "Racing suits", "Quilted suits", "Driver gear"],
    photo: "in quilted blue with white detailing across the shoulders",
    related: ["dash", "heel-r", "under-2", "set-2"],
  },
  grip: {
    detail: "with Red and Black Gauntlets",
    snippet:
      "Choose Pitline Grip RS racing gloves by hand circumference. Compare the red and black gauntlet, shaped cuff and dark finger panels with the shorter Dash glove.",
    body: "The red gauntlet extends past the wrist, with dark panels over the fingers. Compare the shaped cuff with your suit sleeve while holding the wheel. If you prefer a shorter cuff, take a look at the orange-trimmed Dash.",
    highlights: ["Gauntlet style", "Shaped red cuff", "Dark finger panels"],
    tags: ["Auto racing", "Racing gloves", "Gauntlets", "Driver gear"],
    photo: "with red gauntlet cuffs and dark panels over the fingers",
    related: ["sprint", "dash", "vector", "set-0"],
  },
  vector: {
    detail: "with Long Gauntlet Cuffs",
    snippet:
      "Explore Pitline Vector Gold racing gloves with a textured palm, black gauntlet cuff and gold piping. Check hand sizing and compare the Pace driver set.",
    body: "Gold piping follows the seams from the hand to the long black cuff. If you’re choosing between the Vector and Dash, compare the amount of sleeve overlap you want at the wrist. The Vector is the long-cuff glove in the Pace set.",
    highlights: ["Textured palm", "Long black gauntlet", "Gold seam piping"],
    tags: ["Auto racing", "Racing gloves", "Gauntlets", "Driver gear"],
    photo: "in black with gold piping along the fingers and cuffs",
    related: ["pace", "grip", "dash", "set-1"],
  },
  dash: {
    detail: "with Short Orange Cuffs",
    snippet:
      "Find Pitline Dash racing gloves in black and orange with short cuffs and a contrasting palm. Compare sizes and see the gloves in the Chicane driver set.",
    body: "The Dash puts a band of orange around a shorter cuff, leaving less material over the wrist than the Vector Gold gauntlet. Check where the cuff meets your sleeve as you turn the wheel from side to side.",
    highlights: [
      "Short cuff",
      "Orange trim",
      "Contrasting palm and wrist band",
    ],
    tags: ["Auto racing", "Racing gloves", "Driver gear", "Black and orange"],
    photo: "in black with orange trim and short cuffs",
    related: ["chicane", "grip", "vector", "set-2"],
  },
  shift: {
    detail: "with Red Trim and Ankle Strap",
    snippet:
      "Choose Pitline Shift high-top racing shoes in black and red. See the lace closure and ankle strap, compare EU sizes and explore the complete Sprint set.",
    body: "The Shift combines a lace closure with a separate strap at the ankle. Measure both feet in the socks you wear in the car and compare the longer measurement with the EU chart. Check how the strap sits under your suit leg.",
    highlights: [
      "High ankle with strap",
      "Lace closure",
      "Sold as a pair in EU sizes",
    ],
    tags: ["Auto racing", "Racing shoes", "High tops", "EU sizing"],
    photo: "in black with laces, a red side stripe and an ankle strap",
    related: ["sprint", "heel", "heel-r", "set-0"],
  },
  heel: {
    detail: "in Black with Blue Trim",
    snippet:
      "See the rounded heel and covered ankle tab on Pitline Heel Curve race shoes in black and blue. Compare EU sizes or select your pair in the Pace driver set.",
    body: "The curved heel is the detail to compare with your current driving shoe, especially where it rests on the floor as you move between pedals. A covered tab closes the ankle above the blue sweep on the side.",
    highlights: [
      "Rounded heel profile",
      "Covered ankle tab",
      "Pair in EU sizes",
    ],
    tags: ["Auto racing", "Racing shoes", "EU sizing", "Driver gear"],
    photo: "in black with a blue side sweep and a rounded heel",
    related: ["pace", "shift", "heel-r", "set-1"],
  },
  "heel-r": {
    detail: "in Red with White Side Stripe",
    snippet:
      "Compare EU sizes for the red Pitline Heel R race shoes. See the narrow white side stripe, raised ankle and dark sole, or choose a pair in the Chicane set.",
    body: "A narrow white stripe runs above the dark sole, leaving the upper almost entirely red. Check the ankle height against your suit cuff and compare the shape of the sole with the shoes you already use in the pedal box.",
    highlights: ["Red ankle support", "White side stripe", "Pair in EU sizes"],
    tags: ["Auto racing", "Racing shoes", "EU sizing", "Driver gear"],
    photo: "in bright red with a white side stripe and dark sole",
    related: ["chicane", "shift", "heel", "set-2"],
  },
  "under-0": {
    detail: "in White with High Neck",
    snippet:
      "Find the white Pitline Core Crew long sleeve base layer with a high neck. Compare its fit under a racing suit with the extended hem of the Core Long top.",
    body: "The high neck and long sleeves make the collar and cuffs the two places to check under your suit. Try the Crew with the suit zipped, then reach forward to see where the sleeves finish at the wrist.",
    highlights: ["High neckline", "Long sleeves", "White base layer top"],
    tags: ["Auto racing", "Base layers", "Driver gear", "White"],
    photo: "in white with long sleeves and a high neckline",
    related: ["under-2", "under-1", "sprint"],
  },
  "under-1": {
    detail: "in Black with Contrast Seams",
    snippet:
      "Explore the close-fitting Pitline Night Crew base layer in black. See the contrasting seams and compare the cut with the white Core Crew and Core Long tops.",
    body: "The Night Crew’s contrast stitching makes the seam lines easy to trace across the black top. When trying it under a suit, check how those seams sit across the shoulders with your arms extended toward the wheel.",
    highlights: ["Close-fitting cut", "Black top", "Contrasting seams"],
    tags: ["Auto racing", "Base layers", "Driver gear", "Black"],
    photo: "in black with contrasting seams",
    related: ["under-0", "under-2", "pace"],
  },
  "under-2": {
    detail: "with Extended White Hem",
    snippet:
      "Choose a white Pitline Core Long base layer with an extended hem for tucking into a base-layer bottom. Compare top sizes and the standard Core Crew cut.",
    body: "The Core Long adds length below the waist for drivers who tuck their top into a separate bottom. Try it seated to check how much fabric stays below the waistband and how it folds under your suit belt.",
    highlights: ["Extended hem", "White base layer top", "Tuck-in cut"],
    tags: ["Auto racing", "Base layers", "Driver gear", "White"],
    photo: "in white with long sleeves and contrasting seam lines",
    related: ["under-0", "under-1", "chicane"],
  },
  "set-0": {
    detail: "with Suit, Gloves and Shoes",
    snippet:
      "Build the Pitline Sprint driver set with the black and orange Sprint One suit, Grip RS gloves and Shift high-top shoes. Choose each size independently.",
    body: "This combination brings the Sprint One suit together with red and black Grip RS gauntlets and Shift high tops. Use your torso measurements for the suit, hand circumference for the gloves and EU shoe size for the lace-up pair.",
    highlights: ["Sprint One suit", "Grip RS gloves", "Shift high tops"],
    tags: ["Driver sets", "Racing suits", "Racing gloves", "Racing shoes"],
    photo: "showing the black and orange Sprint One suit",
    related: ["sprint", "grip", "shift", "under-0"],
  },
  "set-1": {
    detail: "with Suit, Gloves and Shoes",
    snippet:
      "Choose the red Pace GT suit, Vector Gold gauntlets and Heel Curve race shoes in the Pitline Pace driver set. Select a separate size for each piece.",
    body: "The Pace set pairs a red quilted suit with long black and gold gauntlets and blue-trimmed Heel Curve shoes. Check how much overlap you want between the glove cuffs and suit sleeves, then choose the rounded-heel shoes in your EU size.",
    highlights: ["Pace GT suit", "Vector Gold gloves", "Heel Curve shoes"],
    tags: ["Driver sets", "Racing suits", "Racing gloves", "Racing shoes"],
    photo: "showing the red quilted Pace GT suit with its waist belt",
    related: ["pace", "vector", "heel", "under-1"],
  },
  "set-2": {
    detail: "with Suit, Gloves and Shoes",
    snippet:
      "Select the blue Chicane racing suit, short-cuff Dash gloves and red Heel R shoes in the Pitline Chicane driver set. Size all three pieces individually.",
    body: "The blue and white Chicane suit comes with orange-trimmed Dash gloves and red Heel R shoes. This is the set to compare if you prefer a shorter glove cuff. Check your sleeve length in a driving position before selecting the suit size.",
    highlights: ["Chicane suit", "Dash gloves", "Heel R shoes"],
    tags: ["Driver sets", "Racing suits", "Racing gloves", "Racing shoes"],
    photo: "showing the blue quilted Chicane suit with white shoulders",
    related: ["chicane", "dash", "heel-r", "under-2"],
  },
  "radio-0": {
    detail: "of Handheld Race Radios",
    snippet:
      "Set up driver and spotter communication with the Arcform Signal A2 analog radio pair. Compare the Paddock headset, Stage helmet audio and car cable options.",
    body: "Start with one A2 for the driver and one for the spotter. For the driver’s side, compare the Stage helmet kit and the cable route through the car. At the spotter’s station, check the Paddock headset connector against the A2 radio.",
    highlights: [
      "Two graphite handsets",
      "Analog radio system",
      "Headset and cables sold separately",
    ],
    tags: ["Two-way radios", "Analog", "Race communications", "Pit crew"],
    photo: "showing two graphite radios with antennas and orange side buttons",
    related: ["crew-0", "mic-0", "straight", "push"],
  },
  "radio-1": {
    detail: "of Handheld Pit Radios",
    snippet:
      "Plan a two-person pit setup with the Arcform Signal D8 digital radio pair. Compare crew headsets, digital helmet audio and separate cables for each station.",
    body: "Map out the two pit positions before choosing accessories. Two crew members may each use a headset, while a driver and crew pairing calls for a helmet lead at one end. Compare the Pit Carbon headset and Circuit kit with your wiring diagram.",
    highlights: [
      "Pair of digital radios",
      "Two crew positions",
      "Separate headset and cable options",
    ],
    tags: ["Two-way radios", "Digital", "Race communications", "Pit crew"],
    photo: "showing two graphite handheld radios with orange controls",
    related: ["crew-1", "mic-1", "coil", "push"],
  },
  "radio-2": {
    detail: "of Handheld Pit Radios",
    snippet:
      "Explore the Arcform Signal Enduro digital radio pair for an endurance crew. Plan each station’s headset, helmet lead and cable connections before ordering.",
    body: "For a team sharing equipment across stints, list which accessories stay with the car and which change with the driver. The Enduro pair provides two radio units. Check each driver’s helmet lead and the crew headset connection separately.",
    highlights: [
      "Two digital handsets",
      "Graphite finish",
      "Cables and headset sold separately",
    ],
    tags: ["Two-way radios", "Digital", "Endurance racing", "Pit crew"],
    photo: "with two graphite radio handsets and upright antennas",
    related: ["crew-2", "mic-2", "coil", "push"],
  },
  "crew-0": {
    detail: "for Analog Pit Radios",
    snippet:
      "See the Arcform Paddock orange crew headset with bright ear cups and an adjustable boom microphone. Check its analog connection against your pit radio.",
    body: "The orange cups make the Paddock easy to pick out among the headsets on a pit stand. For an analog team setup, compare the connector on the headset lead with the one on your radio and check the microphone position while wearing the headband.",
    highlights: [
      "Orange ear cups",
      "Adjustable boom microphone",
      "Analog radio interface",
    ],
    tags: ["Crew headsets", "Analog", "Pit crew", "Race communications"],
    photo: "with orange ear cups, a black headband and boom microphone",
    related: ["radio-0", "mic-0", "push"],
  },
  "crew-1": {
    detail: "for Digital Race Radios",
    snippet:
      "Compare the Arcform Pit Carbon digital crew headset with a flexible boom microphone and carbon-look ear cups. Review the radio interface for your pit position.",
    body: "A flexible boom lets the crew member position the microphone on the Pit Carbon. If the headset will move between pit stations, compare the radio connector at each station and note any differences in the cables already there.",
    highlights: [
      "Carbon-look ear cups",
      "Flexible microphone",
      "Digital radio interface",
    ],
    tags: ["Crew headsets", "Digital", "Pit crew", "Race communications"],
    photo: "with dark over-ear cups and a foam-tipped boom microphone",
    related: ["radio-1", "crew-2", "mic-1"],
  },
  "crew-2": {
    detail: "for Digital Pit Radios",
    snippet:
      "Add a second crew position with the Arcform Enduro black wired headset. See the over-head design and compare digital radio connections for the pit stand.",
    body: "The Enduro is a wired option for a second crew member at the pit stand. Trace the lead from that position to the radio, then check the radio model and plug before deciding whether the station needs a separate cable.",
    highlights: [
      "Wired headset",
      "Black over-ear cups",
      "Digital crew station",
    ],
    tags: ["Crew headsets", "Digital", "Endurance racing", "Pit crew"],
    photo: "with black ear cups, a padded headband and a wired microphone",
    related: ["radio-2", "crew-1", "mic-2"],
  },
  "mic-0": {
    detail: "Kit with Analog Radio Lead",
    snippet:
      "Find the Arcform Stage helmet audio kit with two ear pads, a boom microphone and an analog lead. Check the connection from your helmet to the car radio.",
    body: "The Stage kit puts a pad at each ear and a microphone on a boom. For a rally setup, identify the lead at the intercom or radio first, then check the available space for the pads and microphone with your helmet fitter.",
    highlights: ["Two ear pads", "Boom microphone", "Analog lead"],
    tags: ["Helmet audio", "Analog", "Race communications", "Rally"],
    photo: "kit with two black ear pads, a foam-covered microphone and plug",
    related: ["radio-0", "crew-0", "straight", "push"],
  },
  "mic-1": {
    detail: "Kit with Digital Lead",
    snippet:
      "Compare the Arcform Circuit helmet audio kit with a digital harness lead, twin ear pads and boom microphone. Check the car harness before choosing a lead.",
    body: "The harness lead is the distinguishing part of the Circuit kit. If your team also uses the Tour kit, record which connector the car expects before ordering a second set. Both kits use a pair of ear pads and a boom microphone.",
    highlights: ["Digital harness lead", "Twin ear pads", "Boom microphone"],
    tags: ["Helmet audio", "Digital", "Race communications", "Car wiring"],
    photo: "kit with a black boom microphone, paired ear pads and lead",
    related: ["radio-1", "crew-1", "mic-2", "coil"],
  },
  "mic-2": {
    detail: "Kit with Digital Touring Lead",
    snippet:
      "Review the Arcform Tour helmet audio kit with a digital touring lead, boom microphone and two ear pads. Compare the lead with the Circuit harness option.",
    body: "Choose the Tour when the car’s connection diagram calls for the touring lead. For an endurance team using multiple helmets, record the lead type for each driver so the crew can check the connection before a changeover.",
    highlights: ["Digital touring lead", "Two ear pads", "Boom microphone"],
    tags: ["Helmet audio", "Digital", "Endurance racing", "Car wiring"],
    photo: "kit showing two round black ear pads and a microphone on a boom",
    related: ["radio-2", "crew-2", "mic-1", "straight"],
  },
  straight: {
    detail: "for Race Radio Connections",
    snippet:
      "Compare the Arcform Straight car cable for short race radio runs with the coiled lead. Check the plugs at the helmet and radio before selecting your cable.",
    body: "A straight lead suits a short, direct route between connections. Measure the route along the intended cable path and identify both plugs, including any intermediate harness. Compare the coiled option if the distance changes as the driver moves.",
    highlights: ["Straight black lead", "Short cable runs", "Plug at each end"],
    tags: ["Car wiring", "Radio cables", "Race communications"],
    photo: "with a black lead and silver plugs at both ends",
    related: ["coil", "push", "mic-0", "mic-1"],
  },
  coil: {
    detail: "for In-Car Radio Connections",
    snippet:
      "See the Arcform Coil car cable for race radio wiring with a coiled section for extra reach. Compare the plug ends and routing with the straight car lead.",
    body: "The coiled section extends where the distance between the radio and car connection varies. Check the route at both ends of that movement, then compare the connector diagrams for the radio and harness before choosing the cable.",
    highlights: [
      "Coiled center section",
      "Black lead",
      "Round connectors at both ends",
    ],
    tags: ["Car wiring", "Radio cables", "Race communications"],
    photo: "with a coiled black section and round connectors at both ends",
    related: ["straight", "push", "mic-1", "mic-2"],
  },
  push: {
    detail: "for Race Radio Control",
    snippet:
      "See the Arcform steering wheel push-to-talk switch with a red button and clamp. Check the PTT connector and available mounting space on your race wheel.",
    body: "The red button is the driver’s push-to-talk control for a radio setup. Before ordering, compare the clamp with the space on your steering wheel and check the switch connector against the PTT input on the car harness.",
    highlights: [
      "Red push-to-talk button",
      "Steering wheel clamp",
      "Coiled switch lead",
    ],
    tags: ["Car wiring", "Race communications", "Radio controls"],
    photo: "with a red button on a black clamp and a short coiled lead",
    related: ["coil", "straight", "radio-0", "radio-1"],
  },
  "paddock-3": {
    detail: "for Analog Pit Radio Systems",
    snippet:
      "Explore the orange Arcform Paddock 3 crew headset for an analog pit station. Compare the headband, microphone and radio connection with your current setup.",
    body: "If your team already uses orange Paddock headsets, match the model on the headset label to the radio at each position. Keep a separate record of the plug and cable type for each station when comparing headsets.",
    highlights: ["Orange ear cups", "Overhead band", "Analog interface"],
    tags: ["Crew headsets", "Analog", "Pit crew", "Race communications"],
    photo: "with bright orange cups, a black headband and microphone",
    related: ["crew-0", "radio-0", "mic-0"],
  },
  "kart-s": {
    detail: "in Blue with White Trim",
    snippet:
      "Compare the Kinetic Track Junior blue karting suit in youth sizes 128, 140, 152 and 164. Check the junior chart and seated measurements for your driver.",
    body: "The Track Junior uses a youth size scale. Record the driver’s current height, torso length and inseam, then compare all three with the junior chart. Check sleeve and ankle position with the driver seated in the kart.",
    highlights: ["Junior karting cut", "Blue with white trim", "Youth sizing"],
    tags: ["Karting", "Racing suits", "Junior sizing"],
    photo: "in blue with a white shoulder line",
    related: ["k-club", "k-blue", "k-lime"],
  },
  "kart-g": {
    detail: "for Adults in Black and Orange",
    snippet:
      "Choose Kinetic Kart Control gloves in adult sizes. Compare the black and orange pair by hand circumference and check cuff position at the kart wheel.",
    body: "The Control pair uses adult glove sizes. Measure around the knuckles, then check where the short cuff meets your kart suit with both hands on the steering wheel. The orange trim runs along the edge of the black gloves.",
    highlights: ["Adult kart sizing", "Orange cuff trim", "Sold as a pair"],
    tags: ["Karting", "Racing gloves", "Black and orange"],
    photo: "with black fingers and orange edging around the cuffs",
    related: ["kart-b", "k-lime", "k-blue"],
  },
  "kart-b": {
    detail: "in Red with an Ankle Strap",
    snippet:
      "Find Kinetic Kart Sprint shoes in a red high-top design with an ankle tab. Compare EU shoe sizes and check how the pair fits with your kart suit cuffs.",
    body: "The Sprint’s red upper rises to a tab at the ankle. Measure your feet in karting socks, then use the EU size chart for the pair. Try the tab closed and check the top of the shoe against the leg of your kart suit.",
    highlights: ["Red high top", "Ankle tab", "Pair in EU sizes"],
    tags: ["Karting", "Racing shoes", "High tops", "EU sizing"],
    photo: "in red with a high ankle and dark sole",
    related: ["kart-g", "k-club", "k-lime"],
  },
  lean: {
    detail: "in Black and Yellow",
    snippet:
      "See the Switchback Lean R one-piece motorcycle leather suit in black and yellow with knee sliders. Compare US sizes and check fit with your air vest.",
    body: "With the Lean R’s one-piece cut, check torso length and knee slider position together in your riding posture. If you plan to wear an air vest, bring its exact model and fit requirements to your suit fitting. Gloves are available separately.",
    highlights: [
      "One-piece motorcycle leathers",
      "Contrasting knee sliders",
      "US suit sizes",
    ],
    tags: ["Motorcycle racing", "Leather suits", "Knee sliders", "US sizing"],
    photo: "in black and yellow with contrasting knee sliders",
    related: ["gauntlet", "line"],
  },
  line: {
    detail: "with White and Red Panels",
    snippet:
      "Explore the Switchback Line RS motorcycle leather suit with white and red panels, a pre-curved cut and knee sliders. Compare US sizes for a riding position.",
    body: "The Line RS follows a bent riding posture through the white and red panels. Check shoulder reach, wrist overlap and knee position in your usual tuck. If you intend to use an air vest, confirm compatibility with the exact suit and vest models.",
    highlights: [
      "Pre-curved riding cut",
      "Knee sliders included",
      "Air vest excluded",
    ],
    tags: ["Motorcycle racing", "Leather suits", "Knee sliders", "US sizing"],
    photo: "in white and red with curved panels and knee sliders",
    related: ["gauntlet", "lean"],
  },
  gauntlet: {
    detail: "in Red with Black Trim",
    snippet:
      "Find Switchback Aero motorcycle gauntlets with red leather, dark knuckle panels and long cuffs. Compare hand sizes and check overlap with your suit sleeves.",
    body: "A long cuff runs from the red leather hand over the wrist. Compare its position with the sleeve of your riding suit while reaching for the bars, then check how your fingers sit at the levers with your wrist bent.",
    highlights: [
      "Red leather body",
      "Dark knuckle panel",
      "Long gauntlet cuff",
    ],
    tags: ["Motorcycle racing", "Racing gloves", "Gauntlets"],
    photo: "with red leather, black knuckle panels and long cuffs",
    related: ["lean", "line"],
  },
  bucket: {
    detail: "in Black, Regular or Wide",
    snippet:
      "Compare Regular and Wide options for the black Holdfast Contour bucket race seat. Check cockpit space, brackets and harness routing before freight delivery.",
    body: "Start with the space available in the cockpit and the driver’s seated measurements. Ask your installer to compare the Regular and Wide shells with the bracket layout and shoulder belt path in your car. The seat ships by freight.",
    highlights: [
      "Regular and Wide options",
      "Black seat with red detailing",
      "Freight delivery",
    ],
    tags: ["Vehicle safety", "Race seats", "Harness fit", "Auto racing"],
    photo: "with black bolsters, shoulder openings and red stitching",
    related: ["six", "neck"],
  },
  neck: {
    detail: "with Padded Shoulder Frame",
    snippet:
      "Compare M and L sizes for the Holdfast Arc neck restraint with a padded U-shaped frame. Review the seat angle, belt layout and anchors with a fitter.",
    body: "Bring the helmet, seat details and belt specifications to a fitting for the Arc. Ask the fitter to review how the frame sits across the shoulders and confirm the seat angle, anchor points and harness arrangement as a complete system.",
    highlights: [
      "U-shaped frame",
      "Padded shoulder surfaces",
      "Medium and large options",
    ],
    tags: ["Vehicle safety", "Neck restraints", "Harness fit", "Auto racing"],
    photo: "with a dark woven U-shaped frame and shoulder padding",
    related: ["six", "bucket"],
  },
  six: {
    detail: "in Red with Central Buckle",
    snippet:
      "See the red Holdfast six-point racing harness with a central buckle. Review the seat openings, anchor layout and belt paths with a qualified installer.",
    body: "The six red straps meet at a central buckle. When comparing this harness with your current cockpit layout, bring the seat dimensions and anchor locations to a qualified installer. Include any head and neck restraint in the same fit review.",
    highlights: ["Six-strap layout", "Red webbing", "Central buckle"],
    tags: ["Vehicle safety", "Racing harnesses", "Harness fit", "Auto racing"],
    photo: "showing six red straps and a central buckle",
    related: ["bucket", "neck"],
  },
  archived: {
    detail: "V2 Helmet with Blue Mirror Visor",
    snippet:
      "Identify the earlier Vector V2 race helmet by its dark woven finish and blue mirror visor. Compare the fitting code with current V2 replacement parts.",
    body: "If you’re comparing this earlier helmet with a current model, record its exact label and hinge generation before looking at replacement shields or liner inserts.",
    highlights: ["Earlier V2 model", "Dark woven finish", "Blue mirror shield"],
    tags: ["Auto racing", "Full-face helmets", "V2", "Mirror visors"],
    photo: "helmet with a dark woven finish and blue mirror visor",
    related: ["v2-carbon", "ocean", "pads-1"],
  },
};

// Indexed by catalog identity so reviewed notes survive URL and pricing changes.
const modelNotes: Record<string, [string, string, string]> = {
  "Alpinestars / Supertech Ultra Racing Suit": [
    "ULTRA textile",
    "Single layer",
    "Compare the Supertech Ultra with the Stella GP Pro V3 if the number of layers matters to you. For a fitting, bring the base layer you normally wear in the car.",
  ],
  "Alpinestars / Stella GP Pro V3 Women's Racing Suit": [
    "Stella GP Pro",
    "Women’s racing suits",
    "The open-knit lining sits underneath the outer layers. Check the Stella size chart for your torso length and try the suit seated to see where the stretch panels fall.",
  ],
  "Alpinestars / Tech-1 ZX V4 Racing Gloves": [
    "Tech-1 ZX",
    "External seams",
    "The ZX has seams on the outside of the fingers. Compare this construction with the single-panel upper on the Tech-1 Start V3 when choosing your next pair.",
  ],
  "Alpinestars / Tech-1 Start V3 Racing Gloves": [
    "Tech-1 Start",
    "Extended cuffs",
    "The extended cuff runs past the elastic wrist. Compare the length with the opening on your suit sleeve, particularly if you wear a bulky base layer.",
  ],
  "Alpinestars / SP+ Racing Shoes": [
    "SP+",
    "Suede uppers",
    "Take a look at the asymmetric tread and the shape of the toe when comparing the SP+ with your current driving shoes. Check both feet against the Alpinestars chart.",
  ],
  "Alpinestars / ZX Evo V3 Long Sleeve Base Layer Top": [
    "ZX Evo",
    "Long sleeves",
    "Check the length of the ZX Evo sleeves with your arms extended. Bring your suit and gloves to the fitting to compare the layers at the wrists.",
  ],
  "Alpinestars / KMX-9 V3 Karting Suit": [
    "KMX-9",
    "Two-layer suits",
    "The angled opening distinguishes this KMX-9 from a straight-front suit. For a young driver, compare the separate Youth Graphic 3 version and its size chart.",
  ],
  "Alpinestars / Tech-1 KX V3 Karting Shoes": [
    "Tech-1 KX",
    "Offset lacing",
    "The laces sit to one side of the foot. When comparing the Tech-1 KX with the OMP KS-3, look at the position of the laces and the shape of the heel.",
  ],
  "Alpinestars / Youth KMX-9 V3 Graphic 3 Karting Suit": [
    "KMX-9",
    "Youth karting",
    "The Graphic 3 is the youth version of the KMX-9 V3. Use the junior measurements when comparing shoulder reach and waist position in the kart.",
  ],
  "Alpinestars / Tech-1 K Race V2 Pure Karting Gloves": [
    "Tech-1 K Race",
    "Synthetic suede",
    "The seams sit inside the fingers of this karting glove. Check the finger lengths with your hand curled around the rim and the cuff in place.",
  ],
  "Alpinestars / Tech-1 Race V4 Gloves": [
    "Tech-1 Race",
    "Silicone palms",
    "Look for the Race V4 designation when matching an existing pair. The Tech-1 ZX V4 and Start V3 are separate glove designs in the same range.",
  ],
  "Arai / GPV-R Full-Face Helmet": [
    "GPV-R",
    "Center latch",
    "The GPV-R places the release in the middle of the visor. If you are also ordering a spare shield, compare the latch and model marking with the replacement part.",
  ],
  "Arai / GP-J3 Open-Face Helmet": [
    "GP-J3",
    "Open-face design",
    "The GP-J3 has an open front and contoured padding on the sides. Bring any eyewear or communications equipment you use when checking the fit.",
  ],
  "Arai / SK-6 Karting Helmet": [
    "SK-6",
    "Kart racing",
    "The SK-6 and SKV-R are separate karting models. Record the exact shell designation before choosing visors or liner parts for the SK-6.",
  ],
  "Arai / SKV-R Karting Helmet": [
    "SKV-R",
    "GP-VAS",
    "Look for the GP-VAS designation when comparing shields. The SKV-R has a central release, a useful detail to record when selecting a spare visor.",
  ],
  "Arai / GPV-R and SKV-R Replacement Visor": [
    "GPV-R",
    "SKV-R",
    "Check the model label on the shell and the central latch on the existing shield. Keep the complete GPV-R or SKV-R designation handy when comparing visor options.",
  ],
  "Arai / CK-6 Cheek Pads": [
    "CK-6",
    "Cheek pads",
    "Look for the thickness printed on the liner insert you are replacing. A helmet size and a pad thickness describe two different measurements.",
  ],
  "Bell Racing / MAG SA2025": [
    "MAG",
    "Anti-glare peak",
    "The MAG is the open-face member of this selection. Compare its peak with the full visor on the M8 Sport, then check the rules for your event.",
  ],
  "Bell Racing / K1 Sport SA2025": [
    "K1 Sport",
    "Helmet ventilation",
    "Compare the K1 Sport’s vents around the chin, brow and crown with the lever-operated upper vents on the M8 Sport. Check the shell label before selecting accessories.",
  ],
  "Bell Racing / M8 Sport SA2025": [
    "M8 Sport",
    "Wide eye opening",
    "The upper vent controls and wide opening are two details to compare with the K1 Sport. Bring your driving glasses to a fitting if you race with them.",
  ],
  "Bell Racing / XD7 Ultra SA2025": [
    "XD7 Ultra",
    "Carbon shell",
    "The XD7 Ultra has a carbon shell, while the RS7 Pro uses a composite shell. Check the exact XD7 designation before choosing a spare shield or vent kit.",
  ],
  "Bell Racing / RS7 Pro SA2025": [
    "RS7 Pro",
    "Composite shell",
    "This RS7 Pro is the car racing version. The similarly named RS7-K is a karting model with its own size choices and product references.",
  ],
  "Bell Racing / RS7-K Karting Helmet": [
    "RS7-K",
    "Kart racing",
    "Look for the K suffix before comparing this helmet with the RS7 Pro. The RS7-K Stamina and Ultra are listed separately for a side-by-side comparison.",
  ],
  "Bell Racing / RS7-K Stamina Karting Helmet": [
    "RS7-K Stamina",
    "Kart racing",
    "Check the Stamina size options before choosing. The RS7-K Ultra has a different spread of sizes, so compare the label for each version.",
  ],
  "Bell Racing / RS7-K Ultra Karting Helmet": [
    "RS7-K Ultra",
    "Kart racing",
    "The Ultra lists individual sizes through 61+. Match the exact size label on your order to the Ultra chart, including the plus sign on the largest option.",
  ],
  "Bell Racing / KC7-CMR Karting Helmet": [
    "KC7-CMR",
    "Kart racing",
    "The KC7-CMR has its own size range. Record the full CMR model code before comparing spare parts with those for other Bell kart helmets.",
  ],
  "Bell Racing / SE07 3 mm Clear DSAF Shield": [
    "SE07",
    "2010041",
    "Choose the clear finish by checking the 2010041 reference as well as the 3 mm thickness. The blue mirror version has a different part number.",
  ],
  "Bell Racing / SE07 3 mm Blue Mirror DSAF Shield": [
    "SE07",
    "2010047",
    "Look for 2010047 when replacing a blue mirror SE07. Confirm the shield thickness, pivot fittings and any tint restrictions for your event.",
  ],
  "Bell Racing / Air Intake Central Kit": [
    "2060041",
    "Helmet ventilation",
    "This kit covers the central intake. Compare the two pieces with your existing inlet and check part 2060041 against the parts diagram for your helmet.",
  ],
  "Bell Racing / MAG and MAG Rally Pivot Kit": [
    "2020213",
    "Pivot hardware",
    "The MAG and MAG Rally pivot kit uses the 2020213 reference. Have the shell model and the part you are replacing to hand when checking the order.",
  ],
  "Bison / Bright Future Thor.2 Motorcycle Racing Suit": [
    "Bright Future",
    "Thor.2",
    "Use the Thor.2 chart for the one-piece suit. If you ride with additional layers, ask about the space they need before settling on a stock size.",
  ],
  "Bison / Bright Future Thor.1 Motorcycle Racing Suit": [
    "Bright Future",
    "Thor.1",
    "The black and fluorescent yellow panels distinguish this edition from the Maverick Thor.1. Compare the color layout with the Bright Future gloves if you want a coordinated set.",
  ],
  "Bison / Maverick Thor.1 Motorcycle Racing Suit": [
    "Maverick",
    "Thor.1",
    "The Maverick combines white, brown and orange on a one-piece suit. For a matching glove, compare the colors on the Maverick Thor.4 gauntlet.",
  ],
  "Bison / Maverick Thor.2 Motorcycle Racing Suit": [
    "Maverick",
    "Thor.2",
    "The wrist and neck edges have a neoprene finish. When trying the Maverick, check where the flex panels sit with your elbows and knees bent.",
  ],
  "Bison / Bright Future Thor.1 Motorcycle Racing Gloves": [
    "Bright Future",
    "Thor.1",
    "Compare the vented knuckle pieces and plastic palm sliders with the materials on the Thor.2. Check the wrist opening against the end of your suit sleeve.",
  ],
  "Bison / Bright Future Thor.2 Motorcycle Racing Gloves": [
    "Bright Future",
    "Thor.2",
    "The straps cross over the wrist on the Thor.2. Compare that closure with the single cuff strap on the Thor.3 before choosing a gauntlet.",
  ],
  "Bison / Bright Future Thor.3 Motorcycle Racing Gloves": [
    "Bright Future",
    "Thor.3",
    "Look at the overlapping panels on the fingers and the single strap at the cuff. Check fingertip room with your hand in a riding position.",
  ],
  "Bison / Bright Future Thor.4 Motorcycle Racing Gloves": [
    "Bright Future",
    "Thor.4",
    "This Bright Future version uses an extended cuff. Check the length alongside your suit sleeve and compare the slider construction with the Thor.1.",
  ],
  "Bison / Maverick Thor.4 Motorcycle Racing Gloves": [
    "Maverick",
    "Thor.4",
    "The Maverick has a pull tab at the wrist and linked outer fingers. If you already ride in a Maverick suit, compare the glove cuff with your sleeve opening.",
  ],
  "Chicane / Men's GT3 Racing Shoes": [
    "GT3",
    "Men’s driving shoes",
    "For the men’s GT3, compare your foot length against the Chicane chart and check the width across the suede upper with your driving socks on.",
  ],
  "Chicane / Women's GT3 Racing Shoes": [
    "GT3",
    "Women’s driving shoes",
    "The women’s GT3 has its own size choices. Compare the midsole and tread profile with your current driving shoe before selecting a size.",
  ],
  "Cobra / Imola Pro-Fit Fixed Back Seat": [
    "Imola Pro-Fit",
    "Fixed-back seats",
    "Compare the standard and GT shell widths with your seated measurements and the space available in the car. Ask your installer to review the seat drawing and mounts.",
  ],
  "FLY Racing / Kinetic Lite Helmet": [
    "Kinetic Lite",
    "Off-road helmets",
    "The Lite has removable cheek pads. For a replacement set, keep both the helmet size and the marking on the current pads available when asking about parts.",
  ],
  "FLY Racing / Kinetic Verdict Helmet": [
    "Kinetic Verdict",
    "Off-road helmets",
    "The Verdict features a nose guard within the opening. Bring your goggles to a fitting and compare the frame shape with the helmet opening.",
  ],
  "FLY Racing / Kinetic Verdict Kryptek Helmet": [
    "Kinetic Verdict",
    "Kryptek",
    "Kryptek identifies the black and gray graphic edition of the Verdict. Check the complete color name when coordinating your off-road gear.",
  ],
  "FLY Racing / Formula CP Solid Helmet": [
    "Formula CP",
    "Off-road helmets",
    "Compare the CP Solid’s polycarbonate alloy shell with the mixed-fiber construction on the CC Glide. The two Formula versions have separate finishes.",
  ],
  "FLY Racing / Formula CC Glide Helmet": [
    "Formula CC",
    "Glide",
    "The Glide version combines several fibers in the shell. Compare the available graphics with the solid finish of the Formula CP before choosing your helmet.",
  ],
  "FLY Racing / Formula S Carbon Helmet": [
    "Formula S",
    "12K carbon",
    "The 12K shell is available in two finishes in the Formula S Carbon range. Check the selected finish and size together before adding it to your cart.",
  ],
  "FLY Racing / Formula S Carbon Protocol Helmet": [
    "Formula S",
    "Quin sensor",
    "The Protocol version includes a sensor. Review current phone and app support with FLY Racing if you plan to use the connected features.",
  ],
  "G-Force / Rookie Youth Full-Face Helmet": [
    "Rookie",
    "Youth helmets",
    "The Rookie comes with separate sizing pads. Ask a qualified fitter to check the young driver’s current measurements against the Rookie chart.",
  ],
  "HANS / HANS III Quick Click": [
    "HANS III",
    "Quick Click",
    "Use the complete DK14237411SFI part number to distinguish the Quick Click version from a post-anchor restraint. Have your installer check the helmet hardware and seat angle.",
  ],
  "HANS / HANS IV Post Anchor": [
    "HANS IV",
    "Post anchors",
    "The H4M20PASFI identifier refers to the medium post-anchor version. Confirm the anchor type on your helmet with your fitter before ordering.",
  ],
  "HJC / H10 Full-Face Helmet": [
    "H10",
    "Tear-off posts",
    "For a spare shield or tear-offs, record the H10 model and the post layout on your visor. Verify each part number against the HJC parts list.",
  ],
  "Hytera / BD-502 UHF Digital Radio": [
    "BD-502",
    "Digital radios",
    "The BD-502 supports both analog and digital operation. Compare your crew’s channel plan with the radio specification and confirm the headset connector with your supplier.",
  ],
  "Hytera / TC-508 UHF Analog Radio": [
    "TC-508",
    "Analog radios",
    "This analog handheld has 16 channels. Check the channel plan and the connector on your current speaker or headset before ordering crew equipment.",
  ],
  "I/O Port Racing Supplies / Seat Back Brace": [
    "Seat bracing",
    "Mounting hardware",
    "The quick-release pin is intended for adjustment between drivers. Ask your installer to compare the brace dimensions with the seat and mounting points in your car.",
  ],
  "Motorola / CM200d Digital Radio": [
    "CM200d",
    "MOTOTRBO",
    "The CM200d indicates channels by number. List the channels your crew uses and confirm the radio configuration, microphone and loom references before ordering.",
  ],
  "OMP / Tecnica Super Light Racing Suit": [
    "Tecnica",
    "Flat seams",
    "The ventilation panels run down the sides and under the arms. Check the position of those panels in the seat with your usual base layer on.",
  ],
  "OMP / First Elle Women's Racing Suit": [
    "First Elle",
    "Women’s racing suits",
    "The sleeves attach with a floating construction. Check shoulder reach and sleeve length against the First Elle chart, especially when comparing suit cuts.",
  ],
  "OMP / Tecnica Racing Gloves": [
    "Tecnica",
    "Suede palms",
    "The Tecnica combines a suede contact surface with an adjustable wrist strap. Check the strap position where your suit sleeve and glove meet.",
  ],
  "OMP / First Racing Shoes": [
    "First",
    "Rounded heel",
    "The heel is rounded and the toe reinforced. Compare those two areas with your current driving shoes and check space around the ankle strap.",
  ],
  "OMP / KS-3 Karting Shoes": [
    "KS-3",
    "Kart racing",
    "The KS-3 has mesh sections in the upper and padding at the heel. Compare the heel position and upper fit while wearing your usual karting socks.",
  ],
  "OMP / HRC-R Air Carbon Containment Seat": [
    "HRC-R Air",
    "Carbon seats",
    "The cooling kit and perforated cushion are part of this Air version. Discuss space for the cooling equipment and seat mounts with your installer.",
  ],
  "RaceCom / Single Radio Headset": [
    "Single radio",
    "Crew communications",
    "Compare the overhead and behind-the-head band layouts with any headwear you use on pit lane. Confirm the lead for your precise radio model.",
  ],
  "RaceCom / Dual Radio Headset": [
    "Dual radio",
    "Crew communications",
    "The two earcups have separate push-to-talk controls. Write down both radio models before checking connector and lead options with your crew.",
  ],
  "RaceCom / Trac-Com Instructor Helmet Kit V2": [
    "Trac-Com",
    "Instructor audio",
    "This V2 kit combines the instructor’s helmet speakers and R7 microphone. Ask about the connection to your existing intercom and what additional leads you may need.",
  ],
  "RaceCom / Integrated Radio Box": [
    "Radio mounts",
    "In-car communications",
    "Choose the wiring configuration by checking the full radio model. Confirm the required plug and mounting space before you order the removable box.",
  ],
  "RaceCom / Trac-Com V4 Intercom": [
    "Trac-Com",
    "Driver coaching",
    "Independent volume settings let the driver and instructor choose their own levels. Check which headset, helmet kit and connection leads you will use with the V4.",
  ],
  "RaceQuip / PRO25 Full Face Helmet": [
    "PRO25",
    "277115RQP",
    "The reference 277115RQP identifies the large gloss white version. Verify the size against the PRO25 fit chart before choosing that part number.",
  ],
  "RaceQuip / Latch & Link 6 Point Harness Set": [
    "Latch & Link",
    "Six-point harnesses",
    "The 712002RQP set has three-inch lap and shoulder belts. Ask your installer to check belt routing and anchor locations against the seat and vehicle drawings.",
  ],
  "Schroth / Enduro 2x2 Racing Harness": [
    "Enduro",
    "T-bar straps",
    "Compare the Enduro’s adjustable T-bar with the individual straps on the Formula version. Ask an installer to review the arrangement for your seat.",
  ],
  "Schroth / Flexi 2x2 Racing Harness": [
    "Flexi",
    "Reversible lap belts",
    "The reversible lap belts are a distinguishing feature of the Flexi. Check the specified attachment and adjuster configuration against your cockpit layout.",
  ],
  "Schroth / Formula 2x2 Racing Harness": [
    "Formula",
    "Fixed lap belts",
    "The Formula version pairs fixed-length lap belts with separate sub straps. Have a qualified installer compare the belt lengths with your seating position.",
  ],
  "Schroth / SHR Super Sport XLT Head Restraint": [
    "SHR Super Sport",
    "Sliding tether",
    "Compare the medium and large XLT choices with the manufacturer’s sizing information. Bring details of your seat angle and helmet fittings to the appointment.",
  ],
  "Schroth / SHR Flex Head Restraint with Pads": [
    "SHR Flex",
    "Helmet posts",
    "The padded version includes helmet posts. Ask about the articulating collar and the hardware required for your particular helmet and belt arrangement.",
  ],
  "Schuberth / SP1 Carbon Evo Full-Face Helmet": [
    "SP1 Carbon Evo",
    "SDL",
    "The SP1 Carbon Evo uses the SDL latch. Check the Evo designation as well as the latch before adding a replacement visor to the order.",
  ],
  "Schuberth / SP1 Hybrid Full-Face Helmet": [
    "SP1 Hybrid",
    "Hybrid shell",
    "The Hybrid combines two shell materials. When looking for a replacement visor, identify the precise SP1 version and check the hardware on the shell.",
  ],
  "Schuberth / SK1 Carbon Evo Karting Helmet": [
    "SK1 Carbon Evo",
    "Kart racing",
    "The SK1 is the karting model in the Carbon Evo range. Record the locking system and full model designation when checking the visor and spare parts.",
  ],
  "Schuberth / Evo SDL Visor for SP1 and SK1 Carbon Evo": [
    "Evo SDL",
    "Carbon Evo",
    "This visor uses a two-stage mechanism. Match the Carbon Evo designation and SDL hardware on the helmet before selecting a finish.",
  ],
  "Schuberth / SP1 and SF4 Cheek Pads": [
    "SP1",
    "SF4",
    "Check the number on the insert you are replacing. The thickness of the cheek pad is a separate measurement from the size printed on the shell.",
  ],
  "Seraphina / Women's Active Base Layer Top": [
    "Active",
    "Women’s base layers",
    "The Active top has a mock neck and ribbed sleeves. Compare its collar height with the neck opening of your suit and check the cuff length with gloves.",
  ],
  "Simpson Racing / Viper Iridium Replacement Shield": [
    "Viper",
    "VPR03",
    "The VPR03 reference distinguishes Iridium Red from the other Viper shield finishes. Check the pivot hardware and event tint requirements before ordering.",
  ],
  "Simpson Racing / HANS M6 Anchor": [
    "HANS",
    "M61HAKSAH",
    "Record the M61HAKSAH reference when checking this anchor with your fitter. Bring the helmet marking and the restraint model to the same appointment.",
  ],
  "Simpson Racing / Hybrid S Small Post Anchor": [
    "Hybrid S",
    "HYSSML11PA",
    "The HYSSML11PA reference identifies the small Hybrid S with post anchors. Confirm your size and helmet hardware with a qualified fitter.",
  ],
  "Stand 21 / Club Series 3 Frontal Head Restraint": [
    "Club Series 3",
    "Sliding tether",
    "The helmet anchors are a separate purchase for this configuration. Check which anchors you need before ordering the Club Series 3 and its supplied accessories.",
  ],
  "TAKATA Racing / Race 4 Snap": [
    "Race 4",
    "Snap fittings",
    "The Race 4 Snap combines a camlock with sewn-in lap clips. Compare these fittings with the Race 4 Bolt and have an installer review your mounting points.",
  ],
  "TAKATA Racing / Race 4 Bolt": [
    "Race 4",
    "Bolt-on fittings",
    "The Race 4 Bolt has stainless steel brackets. Compare its attachment hardware with the clips on the Snap version before asking your installer to check the fit.",
  ],
  "TAKATA Racing / DRIFT III Snap": [
    "DRIFT III",
    "Snap fittings",
    "Look for the Snap designation and push-button buckle when identifying an existing DRIFT III harness. Check the mounting hardware against the vehicle specification.",
  ],
  "TAKATA Racing / DRIFT III Bolt": [
    "DRIFT III",
    "Bolt-on fittings",
    "The DRIFT III Bolt uses sewn-in mounting brackets. Compare the bracket layout with your intended mounting points and ask your installer to review the fit.",
  ],
  "TAKATA Racing / Race 2x2": [
    "Race 2x2",
    "Six-point harnesses",
    "Compare the six-point layout and two-inch webbing with your seat drawing. Have your installer review the anchor points and any head restraint in the same setup.",
  ],
  "Walero / Long Sleeve Racing Base Layer Top": [
    "Outlast",
    "Long sleeves",
    "Try the Walero top with your normal driving layers. Check how far the sleeves extend toward the gloves when your arms reach the steering wheel.",
  ],
};

const guides: Record<string, string> = {
  helmets: "/guides/helmet-fit",
  "driver-gear": "/guides/driver-sizing",
  karting: "/guides/driver-sizing",
  motorcycle: "/guides/motorcycle-fit",
  communications: "/guides/radio-connections",
  "vehicle-safety": "/guides/seat-fit",
};

// Lazy initialization allows catalog search to consume the same content.
let originals: Map<string, Product> | undefined;

function excerpt(text: string) {
  const value = text.trim().replace(/\s+/g, " ");
  if (value.length <= 160) return value;
  return (
    value
      .slice(0, 159)
      .replace(/\s+\S*$/, "")
      .replace(/[,.!?]+$/, "") + "…"
  );
}

function importedContent(p: Product): ProductContent {
  const notes = modelNotes[p.brand + " / " + p.sourceModel];
  const [family, feature, description] = notes ?? [p.sourceModel, "", p.desc];
  const name = p.name.toLowerCase().startsWith(p.brand.toLowerCase() + " ")
    ? p.name
    : `${p.brand} ${p.name}`;
  const types: Record<string, string> = {
    "helmets/auto/full-face": "Full-Face Helmet",
    "helmets/auto/open-face": "Open-Face Helmet",
    "vehicle-safety/harnesses": "Racing Harness",
    "vehicle-safety/restraints": "Head & Neck Restraint",
  };
  const kind = types[p.cat];
  const title =
    kind && !/helmet|harness|restraint/i.test(name) ? name + " " + kind : name;
  const category =
    p.cat === "motorcycle/helmets"
      ? "Off-road helmets"
      : p.cat === "communications/car"
        ? "In-car communications"
        : p.sourceModel === "Seat Back Brace"
          ? "Seat hardware"
          : leaves[p.cat];
  const department = p.cat.split("/")[0];
  const guide =
    p.cat === "motorcycle/helmets"
      ? guides.helmets
      : (guides[department] ?? "/fit-guides");
  const tags = Array.from(
    new Set(
      [p.brand, category, family, feature, p.color].filter(
        (tag): tag is string => !!tag && tag.length <= 55 && !tag.includes("|"),
      ),
    ),
  );
  const imageTitle =
    p.color && !title.toLowerCase().includes(p.color.toLowerCase())
      ? title + " in " + p.color
      : title;
  return {
    title,
    metaTitle: title,
    metaDescription: excerpt(`${title}. ${p.desc}`),
    description,
    highlights: [],
    tags,
    imageAlt: imageTitle,
    imageTitle,
    related: [],
    guide,
    ...p.editorial,
  };
}

export function productContent(p: Product): ProductContent {
  if (p.sourceModel) return importedContent(p);
  originals ??= new Map(seed().map((item) => [item.slug, item]));
  const original = originals.get(p.slug);
  const entry =
    original &&
    original.name === p.name &&
    original.cat === p.cat &&
    original.brand === p.brand &&
    original.color === p.color &&
    original.photo === p.photo &&
    original.fit === p.fit &&
    original.desc === p.desc &&
    original.system === p.system &&
    original.components?.join("|") === p.components?.join("|") &&
    original.variants.map((v) => v.size).join("|") ===
      p.variants.map((v) => v.size).join("|")
      ? copy[p.slug]
      : undefined;
  const name = p.name.toLowerCase().startsWith(p.brand.toLowerCase() + " ")
    ? p.name
    : `${p.brand} ${p.name}`.trim();
  const color = p.color?.replace(/\s*\/\s*/g, " and ");
  const title = entry
    ? `${name} ${entry.detail}`
    : color && !name.toLowerCase().includes(color.toLowerCase())
      ? `${name} in ${color}`
      : name;
  const category = Object.hasOwn(leaves, p.cat)
    ? leaves[p.cat]
    : p.cat.split("/").pop()?.replaceAll("-", " ") || "Motorsport";
  const department = p.cat.split("/")[0];
  const guide = Object.hasOwn(guides, department)
    ? guides[department]
    : "/fit-guides";
  const fallbackTags = [
    ...new Set(
      [category, p.brand, p.fit, ...p.color.split(/\s*\/\s*/)].filter(Boolean),
    ),
  ];
  return {
    title,
    metaTitle: title,
    metaDescription: entry?.snippet ?? excerpt(`${name}. ${p.desc}`),
    description: entry?.body ?? p.desc,
    highlights: entry?.highlights ?? [category, p.color, p.fit].filter(Boolean),
    tags: entry?.tags ?? fallbackTags,
    imageAlt: entry ? `${name} ${entry.photo}` : title,
    imageTitle: color && !title.includes(color) ? `${name} in ${color}` : title,
    related: entry?.related ?? p.components ?? [],
    guide,
    ...p.editorial,
  };
}
