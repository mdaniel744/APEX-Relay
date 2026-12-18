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

export function productContent(p: Product): ProductContent {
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
