export type LabSubject = 'physics' | 'chemistry' | 'biology' | 'math' | 'ict' | 'reactions';

export type LabExperimentId =
  // Physics (existing + 8 new)
  | 'pendulum'
  | 'circuit'
  | 'prism'
  | 'vernier'
  | 'screw-gauge'
  | 'speed-motion'
  | 'power-stairs'
  | 'density'
  | 'thermal'
  | 'optics-mirrors'
  | 'static-electricity'
  // Chemistry (existing + 7 new)
  | 'bohr'
  | 'molecules'
  | 'titration'
  | 'diffusion'
  | 'sublimation'
  | 'gas-co2'
  | 'conductivity'
  | 'crystallization'
  | 'daniell-cell'
  | 'soap-prep'
  // Biology (existing + 7 new)
  | 'plant-cell'
  | 'animal-cell'
  | 'heart'
  | 'flower-ovary'
  | 'osmosis-sap'
  | 'transpiration'
  | 'respiration-heat'
  | 'exhaled-gas'
  | 'geotropism'
  | 'pulse-bp'
  // Higher Mathematics (5 new)
  | 'math-graphs'
  | 'math-conics'
  | 'math-construction'
  | 'math-coords'
  | 'math-mensuration'
  // ICT (4 new)
  | 'ict-os'
  | 'ict-word'
  | 'ict-excel'
  | 'ict-powerpoint'
  // Reactions tab
  | 'reactions';

export interface LabExperimentMeta {
  id: LabExperimentId;
  subject: LabSubject;
  title: string;
  formula: string;
  chapterHint: string;
}

export const LAB_EXPERIMENTS: LabExperimentMeta[] = [
  // ---- Physics (পদার্থবিজ্ঞান) ----
  {
    id: 'vernier',
    subject: 'physics',
    title: 'Vernier Calipers',
    formula: 'L = M + (V × VC)',
    chapterHint: 'Measurement · Class 9–10',
  },
  {
    id: 'screw-gauge',
    subject: 'physics',
    title: 'Screw Gauge',
    formula: 'd = L + (C × LC), A = πd²/4',
    chapterHint: 'Measurement · Class 9–10',
  },
  {
    id: 'speed-motion',
    subject: 'physics',
    title: 'Speed & Motion',
    formula: 'v = s / t · a = g sinθ',
    chapterHint: 'Motion · Class 9–10',
  },
  {
    id: 'power-stairs',
    subject: 'physics',
    title: 'Power Measurement',
    formula: 'P = mgh / t',
    chapterHint: 'Work, Power & Energy · Class 9–10',
  },
  {
    id: 'density',
    subject: 'physics',
    title: 'Density',
    formula: 'ρ = m / (V₂ − V₁)',
    chapterHint: 'Pressure & States · Class 9–10',
  },
  {
    id: 'thermal',
    subject: 'physics',
    title: 'Thermal Properties',
    formula: 'MP = 0°C · BP = 100°C',
    chapterHint: 'Effect of Heat · Class 9–10',
  },
  {
    id: 'optics-mirrors',
    subject: 'physics',
    title: 'Mirrors & Lenses',
    formula: '1/v + 1/u = 1/f',
    chapterHint: 'Reflection & Refraction · Class 9–10',
  },
  {
    id: 'static-electricity',
    subject: 'physics',
    title: 'Static Electricity',
    formula: 'F = k q₁q₂ / r²',
    chapterHint: 'Static Electricity · Class 9–10',
  },
  {
    id: 'pendulum',
    subject: 'physics',
    title: 'Simple Pendulum',
    formula: 'T = 2π√(L / g)',
    chapterHint: 'Motion & Gravity · Class 9–10',
  },
  {
    id: 'circuit',
    subject: 'physics',
    title: "Ohm's Law Circuit",
    formula: 'V = I × R',
    chapterHint: 'Current Electricity · Class 9–10',
  },
  {
    id: 'prism',
    subject: 'physics',
    title: 'Prism Dispersion',
    formula: 'n₁ sinθ₁ = n₂ sinθ₂',
    chapterHint: 'Refraction & Optics · Class 9–10',
  },

  // ---- Chemistry (রসায়ন) ----
  {
    id: 'diffusion',
    subject: 'chemistry',
    title: 'Diffusion Rate',
    formula: 'r ∝ √(T / M)',
    chapterHint: 'States of Matter · Class 9–10',
  },
  {
    id: 'sublimation',
    subject: 'chemistry',
    title: 'Sublimation',
    formula: 'NH₄Cl(s) ⇌ NH₄Cl(g)',
    chapterHint: 'States of Matter · Class 9–10',
  },
  {
    id: 'gas-co2',
    subject: 'chemistry',
    title: 'CO₂ Gas Test',
    formula: 'CaCO₃ + 2HCl → CO₂↑',
    chapterHint: 'Acids & Salts · Class 9–10',
  },
  {
    id: 'conductivity',
    subject: 'chemistry',
    title: 'Conductivity Test',
    formula: 'NaCl(aq) → Na⁺ + Cl⁻',
    chapterHint: 'Chemical Bonds · Class 9–10',
  },
  {
    id: 'crystallization',
    subject: 'chemistry',
    title: 'Crystallization',
    formula: 'CuSO₄·5H₂O ⇌ CuSO₄ + 5H₂O',
    chapterHint: 'Mole & Solutions · Class 9–10',
  },
  {
    id: 'daniell-cell',
    subject: 'chemistry',
    title: 'Daniell Cell',
    formula: 'Zn + Cu²⁺ → Zn²⁺ + Cu (1.10V)',
    chapterHint: 'Electrochemistry · Class 9–10',
  },
  {
    id: 'soap-prep',
    subject: 'chemistry',
    title: 'Soap Preparation',
    formula: 'Oil + 3NaOH → Soap + Glycerol',
    chapterHint: 'Mineral & Organic · Class 9–10',
  },
  {
    id: 'bohr',
    subject: 'chemistry',
    title: 'Bohr Atomic Model',
    formula: '2n² per shell',
    chapterHint: 'Structure of Matter · Class 9–10',
  },
  {
    id: 'molecules',
    subject: 'chemistry',
    title: 'Molecular Geometry',
    formula: 'VSEPR Bond Angles',
    chapterHint: 'Chemical Bonds · Class 9–10',
  },
  {
    id: 'titration',
    subject: 'chemistry',
    title: 'Acid–Base Titration',
    formula: 'V₁S₁ = V₂S₂',
    chapterHint: 'Acids, Bases & Salts · Class 9–10',
  },

  // ---- Biology (জীববিজ্ঞান) ----
  {
    id: 'plant-cell',
    subject: 'biology',
    title: 'Plant Cell',
    formula: 'Wall · Vacuole · Chloroplast',
    chapterHint: 'Cells & Tissues · Class 9–10',
  },
  {
    id: 'animal-cell',
    subject: 'biology',
    title: 'Animal Cell',
    formula: 'Nucleus · Mitochondria · Centriole',
    chapterHint: 'Cells & Tissues · Class 9–10',
  },
  {
    id: 'flower-ovary',
    subject: 'biology',
    title: 'Flower Ovary T.S.',
    formula: '5 Carpels · Axile Placentation',
    chapterHint: 'Reproduction · Class 9–10',
  },
  {
    id: 'osmosis-sap',
    subject: 'biology',
    title: 'Osmosis & Sap Ascent',
    formula: 'Low → High Conc. (Xylem)',
    chapterHint: 'Transport · Class 9–10',
  },
  {
    id: 'transpiration',
    subject: 'biology',
    title: 'Transpiration',
    formula: 'H₂O(l) → H₂O(g) via Stomata',
    chapterHint: 'Transport · Class 9–10',
  },
  {
    id: 'respiration-heat',
    subject: 'biology',
    title: 'Respiration & Heat',
    formula: 'C₆H₁₂O₆ + 6O₂ → 6CO₂ + ATP + Δ',
    chapterHint: 'Bioenergetics · Class 9–10',
  },
  {
    id: 'exhaled-gas',
    subject: 'biology',
    title: 'Exhaled Gas Test',
    formula: 'Ca(OH)₂ + CO₂ → CaCO₃↓',
    chapterHint: 'Gaseous Exchange · Class 9–10',
  },
  {
    id: 'geotropism',
    subject: 'biology',
    title: 'Geotropism',
    formula: '+Geo (Root) · −Geo (Shoot)',
    chapterHint: 'Coordination · Class 9–10',
  },
  {
    id: 'pulse-bp',
    subject: 'biology',
    title: 'Pulse & Blood Pressure',
    formula: 'Rest ~120/80 · Exercise ↑',
    chapterHint: 'Transport · Class 9–10',
  },
  {
    id: 'heart',
    subject: 'biology',
    title: 'Human Heart',
    formula: 'CO = HR × SV',
    chapterHint: 'Transport · Class 9–10',
  },

  // ---- Higher Mathematics (উচ্চতর গণিত) ----
  {
    id: 'math-graphs',
    subject: 'math',
    title: 'Algebraic & Exp Graphs',
    formula: '3x+1 · 3x²+3x+1 · eˣ',
    chapterHint: 'Functions · Class 9–10',
  },
  {
    id: 'math-conics',
    subject: 'math',
    title: 'Circles & Ellipses',
    formula: 'x²+y²−6x−8y−75=0 · x²+9y²=144',
    chapterHint: 'Conics · Class 9–10',
  },
  {
    id: 'math-construction',
    subject: 'math',
    title: 'Isosceles Circumcircle',
    formula: 'R = a² / √(4a² − b²)',
    chapterHint: 'Geometry Construction · Class 9–10',
  },
  {
    id: 'math-coords',
    subject: 'math',
    title: 'Coordinate Area',
    formula: 'Area = ½|Σ(xᵢyᵢ₊₁ − xᵢ₊₁yᵢ)|',
    chapterHint: 'Coordinate Geometry · Class 9–10',
  },
  {
    id: 'math-mensuration',
    subject: 'math',
    title: 'Mensuration (3D)',
    formula: 'V = lwh · TSA · d · ⁴⁄₃πr³',
    chapterHint: 'Solid Geometry · Class 9–10',
  },

  // ---- ICT (তথ্য ও যোগাযোগ প্রযুক্তি) ----
  {
    id: 'ict-os',
    subject: 'ict',
    title: 'OS & Software',
    formula: 'Install · Uninstall · Drivers',
    chapterHint: 'System Maintenance · Class 9–10',
  },
  {
    id: 'ict-word',
    subject: 'ict',
    title: 'Word Processor',
    formula: 'Font · Size · Color · Spell Check',
    chapterHint: 'MS Word · Class 9–10',
  },
  {
    id: 'ict-excel',
    subject: 'ict',
    title: 'Spreadsheets',
    formula: '× · ÷ · % · SUM · AVG',
    chapterHint: 'MS Excel · Class 9–10',
  },
  {
    id: 'ict-powerpoint',
    subject: 'ict',
    title: 'Presentations',
    formula: 'Slides · Theme · Visuals',
    chapterHint: 'MS PowerPoint · Class 9–10',
  },
];

export type ApparatusIconKey =
  | 'pendulum_bob'
  | 'clamp_stand'
  | 'meter_scale'
  | 'stopwatch'
  | 'protractor'
  | 'battery'
  | 'ammeter'
  | 'voltmeter'
  | 'rheostat'
  | 'switch_key'
  | 'wire'
  | 'prism'
  | 'ray_box'
  | 'model_kit'
  | 'burette'
  | 'pipette'
  | 'conical_flask'
  | 'indicator_bottle'
  | 'beaker'
  | 'test_tube'
  | 'bunsen_burner'
  | 'tripod'
  | 'tongs'
  | 'dropper'
  | 'thermometer'
  | 'safety_goggles'
  | 'balance'
  | 'wash_bottle'
  | 'microscope'
  | 'slide'
  | 'petri_dish'
  | 'forceps'
  | 'scalpel'
  | 'cell_model'
  | 'heart_model'
  | 'stethoscope'
  | 'vernier_caliper'
  | 'screw_gauge'
  | 'inclined_plane'
  | 'measuring_cylinder'
  | 'lens_mirror'
  | 'electroscope'
  | 'funnel'
  | 'bulb'
  | 'salt_bridge'
  | 'bell_jar'
  | 'thermos'
  | 'flower_sample'
  | 'bp_cuff'
  | 'compass'
  | 'computer'
  | 'graph_sheet';

export interface LabApparatusItem {
  name: string;
  banglaName?: string;
  icon: ApparatusIconKey;
  quantity: string;
  purpose: string;
  category: LabSubject;
}

export const LAB_APPARATUS: Record<LabExperimentId, LabApparatusItem[]> = {
  vernier: [
    { name: 'Vernier Calipers', banglaName: 'ভার্নিয়ার ক্যালিপার্স', icon: 'vernier_caliper', quantity: '1', purpose: 'Measures outer/inner length, width & height to 0.01 cm', category: 'physics' },
    { name: 'Matchbox / Metal Block', banglaName: 'দেশলাই বাক্স / ব্লক', icon: 'model_kit', quantity: '1', purpose: 'Rectangular specimen for area & volume calculation', category: 'physics' },
    { name: 'Meter Scale', banglaName: 'মিটার স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Cross-checks approximate outer dimensions', category: 'physics' },
  ],
  'screw-gauge': [
    { name: 'Micrometer Screw Gauge', banglaName: 'স্ক্রু গজ', icon: 'screw_gauge', quantity: '1', purpose: 'Measures thin wire diameter to 0.01 mm precision', category: 'physics' },
    { name: 'Circular Copper Wire', banglaName: 'তামার তার', icon: 'wire', quantity: '1', purpose: 'Specimen for cross-sectional area πd²/4', category: 'physics' },
  ],
  'speed-motion': [
    { name: 'Inclined Plane Track', banglaName: 'হেলানো তল', icon: 'inclined_plane', quantity: '1', purpose: 'Provides uniform acceleration down slope θ', category: 'physics' },
    { name: 'Steel Marble', banglaName: 'মার্বেল', icon: 'pendulum_bob', quantity: '1', purpose: 'Rolls smoothly down the graduated ramp', category: 'physics' },
    { name: 'Stopwatch', banglaName: 'স্টপওয়াচ', icon: 'stopwatch', quantity: '1', purpose: 'Records elapsed rolling/sprint time t', category: 'physics' },
    { name: 'Meter Scale', banglaName: 'মিটার স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Marks distance intervals s along the ramp', category: 'physics' },
  ],
  'power-stairs': [
    { name: 'Meter Tape / Scale', banglaName: 'মিটার স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Measures height h of each stair step', category: 'physics' },
    { name: 'Stopwatch', banglaName: 'স্টপওয়াচ', icon: 'stopwatch', quantity: '1', purpose: 'Measures total time t to ascend n stairs', category: 'physics' },
    { name: 'Weighing Balance', banglaName: 'ওজন যন্ত্র', icon: 'balance', quantity: '1', purpose: 'Determines student mass m in kg', category: 'physics' },
  ],
  density: [
    { name: 'Graduated Measuring Cylinder', banglaName: 'মাপচোঙ', icon: 'measuring_cylinder', quantity: '1', purpose: 'Measures water displacement V₂ − V₁', category: 'physics' },
    { name: 'Digital Balance', banglaName: 'ডিজিটাল নিক্তি', icon: 'balance', quantity: '1', purpose: 'Measures dry mass m of solid object', category: 'physics' },
    { name: 'Heavy Solid Stone/Block', banglaName: 'ভারী কঠিন বস্তু', icon: 'pendulum_bob', quantity: '1', purpose: 'Sinks cleanly below water meniscus', category: 'physics' },
  ],
  thermal: [
    { name: 'Borosilicate Beaker (250 mL)', banglaName: 'বিকার', icon: 'beaker', quantity: '1', purpose: 'Holds crushed ice or boiling water sample', category: 'physics' },
    { name: 'Laboratory Thermometer', banglaName: 'থার্মোমিটার', icon: 'thermometer', quantity: '1', purpose: 'Detects 0°C melting and 100°C boiling plateaus', category: 'physics' },
    { name: 'Bunsen Burner', banglaName: 'বুনসেন বার্নার', icon: 'bunsen_burner', quantity: '1', purpose: 'Supplies steady heat energy over time', category: 'physics' },
    { name: 'Tripod Stand & Gauze', banglaName: 'ত্রিপদ স্ট্যান্ড', icon: 'tripod', quantity: '1', purpose: 'Supports beaker safely above burner flame', category: 'physics' },
    { name: 'Stopwatch', banglaName: 'স্টপওয়াচ', icon: 'stopwatch', quantity: '1', purpose: 'Logs temperature every 30 seconds', category: 'physics' },
  ],
  'optics-mirrors': [
    { name: 'Concave Mirror & Convex Lens', banglaName: 'অবতল দর্পণ ও উত্তল লেন্স', icon: 'lens_mirror', quantity: '1 each', purpose: 'Forms real inverted and virtual magnified images', category: 'physics' },
    { name: 'Illuminated Object / Ray Box', banglaName: 'আলোক উৎস', icon: 'ray_box', quantity: '1', purpose: 'Projects clear arrow object onto optical axis', category: 'physics' },
    { name: 'Optical Bench Scale', banglaName: 'অপটিক্যাল বেঞ্চ স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Reads object distance u and image distance v', category: 'physics' },
  ],
  'static-electricity': [
    { name: 'Gold-Leaf Electroscope', banglaName: 'তড়িৎবীক্ষণ যন্ত্র', icon: 'electroscope', quantity: '1', purpose: 'Detects charge by leaf divergence angle', category: 'physics' },
    { name: 'Glass / Ebonite Rod', banglaName: 'কাঁচ বা ইবোনাইট দণ্ড', icon: 'wire', quantity: '2', purpose: 'Builds positive/negative static charge by friction', category: 'physics' },
    { name: 'Silk / Fur Rubbing Cloth', banglaName: 'রেশমি বা পশমি কাপড়', icon: 'petri_dish', quantity: '1', purpose: 'Transfers electrons during friction', category: 'physics' },
  ],
  pendulum: [
    { name: 'Brass Pendulum Bob', banglaName: 'পিতলের বব', icon: 'pendulum_bob', quantity: '1', purpose: 'Acts as the heavy oscillating point mass', category: 'physics' },
    { name: 'Retort Clamp Stand', banglaName: 'ক্ল্যাম্প স্ট্যান্ড', icon: 'clamp_stand', quantity: '1', purpose: 'Holds the suspension thread firmly above the bench', category: 'physics' },
    { name: 'Meter Scale (100 cm)', banglaName: 'মিটার স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Measures effective pendulum length L', category: 'physics' },
    { name: 'Stopwatch', banglaName: 'স্টপওয়াচ', icon: 'stopwatch', quantity: '1', purpose: 'Times 20 complete oscillations accurately', category: 'physics' },
    { name: 'Protractor', banglaName: 'চাঁদা', icon: 'protractor', quantity: '1', purpose: 'Sets small angular amplitude (≤ 15°)', category: 'physics' },
  ],
  circuit: [
    { name: 'DC Battery / Power Pack', banglaName: 'ব্যাটারি', icon: 'battery', quantity: '1', purpose: 'Supplies adjustable voltage V to the circuit', category: 'physics' },
    { name: 'Ammeter (0–5 A)', banglaName: 'অ্যামিটার', icon: 'ammeter', quantity: '1', purpose: 'Measures current I in series', category: 'physics' },
    { name: 'Voltmeter (0–15 V)', banglaName: 'ভোল্টমিটার', icon: 'voltmeter', quantity: '1', purpose: 'Measures potential difference V in parallel', category: 'physics' },
    { name: 'Rheostat / Variable Resistor', banglaName: 'রিওস্ট্যাট', icon: 'rheostat', quantity: '1', purpose: 'Varies resistance R to verify V ∝ I', category: 'physics' },
    { name: 'Plug Key Switch', banglaName: 'সুইচ / চাবি', icon: 'switch_key', quantity: '1', purpose: 'Opens or closes the circuit safely', category: 'physics' },
    { name: 'Connecting Wires', banglaName: 'সংযোগ তার', icon: 'wire', quantity: '6', purpose: 'Connects components with low resistance', category: 'physics' },
  ],
  prism: [
    { name: 'Equilateral Glass Prism', banglaName: 'কাঁচের প্রিজম', icon: 'prism', quantity: '1', purpose: 'Refracts and disperses white light into VIBGYOR', category: 'physics' },
    { name: 'Collimated Ray Box', banglaName: 'রে বক্স / আলোক উৎস', icon: 'ray_box', quantity: '1', purpose: 'Produces a sharp narrow white light beam', category: 'physics' },
    { name: 'Protractor', banglaName: 'চাঁদা', icon: 'protractor', quantity: '1', purpose: 'Measures angle of incidence & deviation δ', category: 'physics' },
    { name: 'Meter Scale', banglaName: 'মিটার স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Traces incident, refracted, and emergent rays', category: 'physics' },
  ],
  diffusion: [
    { name: 'Beakers (Cold / Warm / Hot)', banglaName: 'বিকার', icon: 'beaker', quantity: '3', purpose: 'Compares diffusion rate across temperatures', category: 'chemistry' },
    { name: 'KMnO₄ Crystals', banglaName: 'পটাশিয়াম পারম্যাঙ্গানেট', icon: 'dropper', quantity: '0.5 g', purpose: 'Produces vivid purple diffusing plume', category: 'chemistry' },
    { name: 'Thermometer', banglaName: 'থার্মোমিটার', icon: 'thermometer', quantity: '1', purpose: 'Measures water bath temperature T', category: 'chemistry' },
    { name: 'Stopwatch', banglaName: 'স্টপওয়াচ', icon: 'stopwatch', quantity: '1', purpose: 'Times full uniform color spread', category: 'chemistry' },
  ],
  sublimation: [
    { name: 'Evaporating Dish & Sand+NH₄Cl', banglaName: 'পোর্সেলিন বাটি', icon: 'petri_dish', quantity: '1', purpose: 'Holds solid mixture during heating', category: 'chemistry' },
    { name: 'Inverted Glass Funnel', banglaName: 'উল্টানো ফানেল', icon: 'funnel', quantity: '1', purpose: 'Traps ascending NH₄Cl vapor to deposit pure crystals', category: 'chemistry' },
    { name: 'Bunsen Burner', banglaName: 'বুনসেন বার্নার', icon: 'bunsen_burner', quantity: '1', purpose: 'Heats mixture gently below sand melting point', category: 'chemistry' },
    { name: 'Tripod Stand', banglaName: 'ত্রিপদ স্ট্যান্ড', icon: 'tripod', quantity: '1', purpose: 'Holds evaporating dish above flame', category: 'chemistry' },
  ],
  'gas-co2': [
    { name: 'Conical Flask (CaCO₃ + HCl)', banglaName: 'কোনিক্যাল ফ্লাস্ক', icon: 'conical_flask', quantity: '1', purpose: 'Generates CO₂ gas effervescence', category: 'chemistry' },
    { name: 'Delivery Tube & Cork', banglaName: 'নির্গমন নল', icon: 'wire', quantity: '1', purpose: 'Channels evolved CO₂ gas into lime water', category: 'chemistry' },
    { name: 'Test Tube (Lime Water)', banglaName: 'টেস্ট টিউব', icon: 'test_tube', quantity: '1', purpose: 'Detects CO₂ as Ca(OH)₂ turns milky white', category: 'chemistry' },
    { name: 'Reagent Dropper', banglaName: 'ড্রপার', icon: 'dropper', quantity: '1', purpose: 'Adds dilute HCl safely', category: 'chemistry' },
  ],
  conductivity: [
    { name: 'Glass Beaker (NaCl / Sugar)', banglaName: 'বিকার', icon: 'beaker', quantity: '1', purpose: 'Holds ionic or covalent aqueous solution', category: 'chemistry' },
    { name: 'Graphite Electrodes', banglaName: 'তড়িৎদ্বার', icon: 'wire', quantity: '2', purpose: 'Completes ionic current path inside liquid', category: 'chemistry' },
    { name: 'DC Battery', banglaName: 'ব্যাটারি', icon: 'battery', quantity: '1', purpose: 'Drives electrons through the circuit', category: 'chemistry' },
    { name: 'Indicator Bulb', banglaName: 'বাল্ব', icon: 'bulb', quantity: '1', purpose: 'Glows brightly when mobile ions carry current', category: 'chemistry' },
  ],
  crystallization: [
    { name: 'Boiling Test Tube / Dish', banglaName: 'টেস্ট টিউব / বাটি', icon: 'test_tube', quantity: '1', purpose: 'Holds blue vitriol (CuSO₄·5H₂O) crystals', category: 'chemistry' },
    { name: 'Bunsen Burner', banglaName: 'বুনসেন বার্নার', icon: 'bunsen_burner', quantity: '1', purpose: 'Drives off water of crystallization upon heating', category: 'chemistry' },
    { name: 'Crucible Tongs', banglaName: 'টংস', icon: 'tongs', quantity: '1', purpose: 'Holds hot tube safely away from skin', category: 'chemistry' },
    { name: 'Wash Bottle (Water)', banglaName: 'ওয়াশ বোতল', icon: 'wash_bottle', quantity: '1', purpose: 'Adds water to restore blue CuSO₄ color', category: 'chemistry' },
  ],
  'daniell-cell': [
    { name: 'ZnSO₄ & CuSO₄ Beakers', banglaName: 'দুটি বিকার', icon: 'beaker', quantity: '2', purpose: 'Separate anode and cathode half-cells', category: 'chemistry' },
    { name: 'U-Shape Salt Bridge (KCl)', banglaName: 'লবণ সেতু', icon: 'salt_bridge', quantity: '1', purpose: 'Maintains electrical neutrality between solutions', category: 'chemistry' },
    { name: 'Voltmeter (0–2 V)', banglaName: 'ভোল্টমিটার', icon: 'voltmeter', quantity: '1', purpose: 'Reads EMF ≈ 1.10 V of Daniell cell', category: 'chemistry' },
    { name: 'Connecting Wires', banglaName: 'সংযোগ তার', icon: 'wire', quantity: '2', purpose: 'Carries electron flow from Zn to Cu', category: 'chemistry' },
  ],
  'soap-prep': [
    { name: 'Borosilicate Beaker (250 mL)', banglaName: 'বিকার', icon: 'beaker', quantity: '1', purpose: 'Holds vegetable oil/fat and aqueous NaOH', category: 'chemistry' },
    { name: 'Bunsen Burner & Tripod', banglaName: 'বুনসেন বার্নার', icon: 'bunsen_burner', quantity: '1', purpose: 'Warms reaction mixture for saponification', category: 'chemistry' },
    { name: 'Caustic Soda Bottle (NaOH)', banglaName: 'কস্টিক সোডা', icon: 'indicator_bottle', quantity: '1', purpose: 'Alkali reagent reacting with triglycerides', category: 'chemistry' },
    { name: 'Safety Goggles', banglaName: 'নিরাপত্তা চশমা', icon: 'safety_goggles', quantity: '1', purpose: 'Protects eyes against corrosive alkali splashes', category: 'chemistry' },
  ],
  bohr: [
    { name: '3D Atomic Model Kit', banglaName: 'পরমাণু মডেল কিট', icon: 'model_kit', quantity: '1 set', purpose: 'Visualizes nucleus and K/L/M/N electron shells', category: 'chemistry' },
    { name: 'Reference Chart', banglaName: 'পর্যায় সারণি চার্ট', icon: 'protractor', quantity: '1', purpose: 'Verifies atomic number Z and shell capacity 2n²', category: 'chemistry' },
    { name: 'Safety Goggles', banglaName: 'নিরাপত্তা চশমা', icon: 'safety_goggles', quantity: '1', purpose: 'Standard lab safety requirement', category: 'chemistry' },
  ],
  molecules: [
    { name: 'Ball-and-Stick Molecular Kit', banglaName: 'আণবিক মডেল কিট', icon: 'model_kit', quantity: '1 set', purpose: 'Builds H₂O, CO₂, CH₄, NH₃, and NaCl lattice', category: 'chemistry' },
    { name: 'Protractor', banglaName: 'চাঁদা', icon: 'protractor', quantity: '1', purpose: 'Measures VSEPR bond angles (104.5°–180°)', category: 'chemistry' },
    { name: 'Digital Balance', banglaName: 'ডিজিটাল নিক্তি', icon: 'balance', quantity: '1', purpose: 'Illustrates molar mass comparisons', category: 'chemistry' },
  ],
  titration: [
    { name: 'Graduated Burette (50 mL)', banglaName: 'বুরেট', icon: 'burette', quantity: '1', purpose: 'Delivers exact volumes of standard base (NaOH)', category: 'chemistry' },
    { name: 'Retort Clamp Stand', banglaName: 'বুরেট স্ট্যান্ড', icon: 'clamp_stand', quantity: '1', purpose: 'Supports the burette vertically', category: 'chemistry' },
    { name: 'Volumetric Pipette (25 mL)', banglaName: 'পিপেট', icon: 'pipette', quantity: '1', purpose: 'Transfers a fixed volume of acid analyte', category: 'chemistry' },
    { name: 'Conical Flask (250 mL)', banglaName: 'কোনিক্যাল ফ্লাস্ক', icon: 'conical_flask', quantity: '2', purpose: 'Holds analyte for swirling without spilling', category: 'chemistry' },
    { name: 'Indicator Bottle (Phenolphthalein)', banglaName: 'নির্দেশক বোতল', icon: 'indicator_bottle', quantity: '1', purpose: 'Signals pH endpoint via pink color change', category: 'chemistry' },
    { name: 'Distilled Water Wash Bottle', banglaName: 'ওয়াশ বোতল', icon: 'wash_bottle', quantity: '1', purpose: 'Rinses glassware cleanly before titration', category: 'chemistry' },
  ],
  'plant-cell': [
    { name: 'Compound Light Microscope', banglaName: 'যৌগিক অণুবীক্ষণ যন্ত্র', icon: 'microscope', quantity: '1', purpose: 'Magnifies onion epidermis cells up to 400×', category: 'biology' },
    { name: 'Glass Slide & Cover Slip', banglaName: 'স্লাইড ও কভার স্লিপ', icon: 'slide', quantity: '2', purpose: 'Mounts stained plant tissue flatly', category: 'biology' },
    { name: 'Forceps (Tweezers)', banglaName: 'চিমটা', icon: 'forceps', quantity: '1', purpose: 'Peels thin translucent onion epidermal layer', category: 'biology' },
    { name: 'Dropper (Safranin Stain)', banglaName: 'ড্রপার', icon: 'dropper', quantity: '1', purpose: 'Applies dye to highlight cell wall & nucleus', category: 'biology' },
    { name: 'Petri Dish', banglaName: 'পেট্রি ডিশ', icon: 'petri_dish', quantity: '1', purpose: 'Holds trimmed tissue samples in water', category: 'biology' },
    { name: '3D Plant Cell Model', banglaName: 'উদ্ভিদ কোষ মডেল', icon: 'cell_model', quantity: '1', purpose: 'Shows vacuole, chloroplasts, and cellulose wall', category: 'biology' },
  ],
  'animal-cell': [
    { name: 'Compound Light Microscope', banglaName: 'যৌগিক অণুবীক্ষণ যন্ত্র', icon: 'microscope', quantity: '1', purpose: 'Observes stained cheek epithelial cells', category: 'biology' },
    { name: 'Glass Slide & Cover Slip', banglaName: 'স্লাইড ও কভার স্লিপ', icon: 'slide', quantity: '2', purpose: 'Protects soft animal cell smear on stage', category: 'biology' },
    { name: 'Dropper (Methylene Blue)', banglaName: 'ড্রপার', icon: 'dropper', quantity: '1', purpose: 'Stains nucleus dark blue for clear contrast', category: 'biology' },
    { name: 'Forceps', banglaName: 'চিমটা', icon: 'forceps', quantity: '1', purpose: 'Places cover slip gently without air bubbles', category: 'biology' },
    { name: 'Petri Dish', banglaName: 'পেট্রি ডিশ', icon: 'petri_dish', quantity: '1', purpose: 'Rinses specimen and holds cotton swabs', category: 'biology' },
    { name: '3D Animal Cell Model', banglaName: 'প্রাণী কোষ মডেল', icon: 'cell_model', quantity: '1', purpose: 'Displays mitochondria, centrioles & Golgi body', category: 'biology' },
  ],
  'flower-ovary': [
    { name: 'Hibiscus / Datura Flower Ovary', banglaName: 'জবা / ধুতুরা ফুলের ডিম্বাশয়', icon: 'flower_sample', quantity: '1', purpose: 'Specimen for transverse section (T.S.)', category: 'biology' },
    { name: 'Dissection Scalpel / Blade', banglaName: 'স্ক্যালপেল / ব্লেড', icon: 'scalpel', quantity: '1', purpose: 'Cuts thin uniform cross-section slices', category: 'biology' },
    { name: 'Compound Microscope', banglaName: 'অণুবীক্ষণ যন্ত্র', icon: 'microscope', quantity: '1', purpose: 'Inspects carpels, locules & ovules', category: 'biology' },
    { name: 'Glass Slide & Forceps', banglaName: 'স্লাইড ও চিমটা', icon: 'slide', quantity: '1', purpose: 'Mounts slice cleanly without tearing', category: 'biology' },
  ],
  'osmosis-sap': [
    { name: 'Scooped Potato / Raisins', banglaName: 'আলু / কিসমিস', icon: 'cell_model', quantity: '1', purpose: 'Acts as living semi-permeable membrane', category: 'biology' },
    { name: 'Beaker (Water & Safranin)', banglaName: 'বিকার ও স্যাফ্রানিন', icon: 'beaker', quantity: '1', purpose: 'Supplies solvent/dye for osmosis & xylem rise', category: 'biology' },
    { name: 'Dropper (Safranin)', banglaName: 'ড্রপার', icon: 'dropper', quantity: '1', purpose: 'Stains xylem vessels in Peperomia stem', category: 'biology' },
  ],
  transpiration: [
    { name: 'Glass Bell Jar / Polybag', banglaName: 'বেল জার', icon: 'bell_jar', quantity: '1', purpose: 'Traps transpired water vapor around foliage', category: 'biology' },
    { name: 'Potted Leafy Plant', banglaName: 'টবসহ চারাগাছ', icon: 'flower_sample', quantity: '1', purpose: 'Releases vapor through leaf stomata', category: 'biology' },
    { name: 'Stopwatch', banglaName: 'স্টপওয়াচ', icon: 'stopwatch', quantity: '1', purpose: 'Tracks droplet condensation time', category: 'biology' },
  ],
  'respiration-heat': [
    { name: 'Insulated Thermos Flasks', banglaName: 'থার্মোফ্লাস্ক', icon: 'thermos', quantity: '2', purpose: 'Retains heat evolved by germinating gram seeds', category: 'biology' },
    { name: 'Laboratory Thermometer', banglaName: 'থার্মোমিটার', icon: 'thermometer', quantity: '2', purpose: 'Compares ΔT of live vs boiled control seeds', category: 'biology' },
    { name: 'Germinating Gram Seeds', banglaName: 'অঙ্কুরিত ছোলা বীজ', icon: 'petri_dish', quantity: '50 g', purpose: 'Performs aerobic respiration releasing heat', category: 'biology' },
  ],
  'exhaled-gas': [
    { name: 'Test Tube (Lime Water)', banglaName: 'টেস্ট টিউব (চুনের পানি)', icon: 'test_tube', quantity: '2', purpose: 'Turns milky with CaCO₃ upon CO₂ exposure', category: 'biology' },
    { name: 'Glass Blowing Straw', banglaName: 'কাঁচের নল', icon: 'wire', quantity: '1', purpose: 'Bubbles exhaled air safely into lime water', category: 'biology' },
  ],
  geotropism: [
    { name: 'Germinating Gram Seeds', banglaName: 'অঙ্কুরিত ছোলা বীজ', icon: 'petri_dish', quantity: '4', purpose: 'Shows roots bending down and shoots bending up', category: 'biology' },
    { name: 'Glass Jar / Moist Cotton', banglaName: 'কাঁচের বয়াম', icon: 'beaker', quantity: '1', purpose: 'Supports seedlings at adjustable gravity orientation', category: 'biology' },
    { name: 'Protractor', banglaName: 'চাঁদা', icon: 'protractor', quantity: '1', purpose: 'Measures curvature angle of root & shoot', category: 'biology' },
  ],
  'pulse-bp': [
    { name: 'Sphygmomanometer (BP Cuff)', banglaName: 'রক্তচাপ মাপার যন্ত্র', icon: 'bp_cuff', quantity: '1', purpose: 'Measures systolic/diastolic blood pressure (mmHg)', category: 'biology' },
    { name: 'Stethoscope', banglaName: 'স্টেথোস্কোপ', icon: 'stethoscope', quantity: '1', purpose: 'Listens to Korotkoff & lub-dub pulse sounds', category: 'biology' },
    { name: 'Stopwatch', banglaName: 'স্টপওয়াচ', icon: 'stopwatch', quantity: '1', purpose: 'Measures pulse rate before & after exercise', category: 'biology' },
  ],
  heart: [
    { name: '3D Cutaway Human Heart Model', banglaName: 'হৃৎপিণ্ড মডেল', icon: 'heart_model', quantity: '1', purpose: 'Shows 4 chambers, valves, aorta & vena cava', category: 'biology' },
    { name: 'Stethoscope', banglaName: 'স্টেথোস্কোপ', icon: 'stethoscope', quantity: '1', purpose: 'Listens to lub-dub heartbeat & measures BPM', category: 'biology' },
    { name: 'Stopwatch', banglaName: 'স্টপওয়াচ', icon: 'stopwatch', quantity: '1', purpose: 'Counts pulse beats per minute (BPM)', category: 'biology' },
    { name: 'Dissection Scalpel (Demo)', banglaName: 'স্ক্যালপেল', icon: 'scalpel', quantity: '1', purpose: 'Demonstrates safe anatomical cross-section', category: 'biology' },
    { name: 'Forceps', banglaName: 'চিমটা', icon: 'forceps', quantity: '1', purpose: 'Identifies valve cusps & septum walls', category: 'biology' },
  ],
  'math-graphs': [
    { name: 'Graph Coordinate Sheet', banglaName: 'গ্রাফ পেপার', icon: 'graph_sheet', quantity: '1', purpose: 'Plots linear, quadratic & exponential curves', category: 'math' },
    { name: 'Meter / Straight Scale', banglaName: 'স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Draws accurate X and Y coordinate axes', category: 'math' },
  ],
  'math-conics': [
    { name: 'Graph Coordinate Sheet', banglaName: 'গ্রাফ পেপার', icon: 'graph_sheet', quantity: '1', purpose: 'Plots circles & ellipses with exact center/foci', category: 'math' },
    { name: 'Geometric Compass', banglaName: 'কম্পাস', icon: 'compass', quantity: '1', purpose: 'Traces circular loci of radius r', category: 'math' },
  ],
  'math-construction': [
    { name: 'Geometric Compass', banglaName: 'কম্পাস', icon: 'compass', quantity: '1', purpose: 'Constructs isosceles sides & perpendicular bisectors', category: 'math' },
    { name: 'Straight Ruler', banglaName: 'স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Measures base b, equal sides a, and circumradius R', category: 'math' },
    { name: 'Protractor', banglaName: 'চাঁদা', icon: 'protractor', quantity: '1', purpose: 'Checks 90° right angles on bisectors', category: 'math' },
  ],
  'math-coords': [
    { name: 'Graph Coordinate Sheet', banglaName: 'গ্রাফ পেপার', icon: 'graph_sheet', quantity: '1', purpose: 'Plots vertices (x, y) of triangles & quadrilaterals', category: 'math' },
    { name: 'Ruler Scale', banglaName: 'স্কেল', icon: 'meter_scale', quantity: '1', purpose: 'Verifies edge distances and polygon perimeter', category: 'math' },
  ],
  'math-mensuration': [
    { name: '3D Solid Models (Cuboid & Sphere)', banglaName: 'ঘনবস্তু ও গোলক মডেল', icon: 'model_kit', quantity: '1 set', purpose: 'Demonstrates volume, surface area & diagonal', category: 'math' },
    { name: 'Vernier Calipers / Tape', banglaName: 'স্কেল / টেপ', icon: 'vernier_caliper', quantity: '1', purpose: 'Measures l, w, h, and diameter 2r', category: 'math' },
  ],
  'ict-os': [
    { name: 'Desktop / Laptop PC', banglaName: 'কম্পিউটার', icon: 'computer', quantity: '1', purpose: 'Installs/uninstalls applications & device drivers', category: 'ict' },
  ],
  'ict-word': [
    { name: 'Desktop / Laptop PC', banglaName: 'কম্পিউটার', icon: 'computer', quantity: '1', purpose: 'Runs MS Word formatting and spell check', category: 'ict' },
  ],
  'ict-excel': [
    { name: 'Desktop / Laptop PC', banglaName: 'কম্পিউটার', icon: 'computer', quantity: '1', purpose: 'Calculates ×, ÷, and % using spreadsheet formulas', category: 'ict' },
  ],
  'ict-powerpoint': [
    { name: 'Desktop / Laptop PC', banglaName: 'কম্পিউটার', icon: 'computer', quantity: '1', purpose: 'Creates formatted slide presentations & visuals', category: 'ict' },
  ],
  reactions: [
    { name: 'Borosilicate Beaker (250 mL)', banglaName: 'বিকার', icon: 'beaker', quantity: '2', purpose: 'Holds reactants safely during heat/gas release', category: 'reactions' },
    { name: 'Test Tube & Rack', banglaName: 'টেস্ট টিউব', icon: 'test_tube', quantity: '4', purpose: 'Observes precipitation and gas effervescence', category: 'reactions' },
    { name: 'Bunsen / Spirit Burner', banglaName: 'বুনসেন বার্নার', icon: 'bunsen_burner', quantity: '1', purpose: 'Ignites combustion reactions (e.g. Mg ribbon)', category: 'reactions' },
    { name: 'Crucible Tongs', banglaName: 'টংস / চিমটা', icon: 'tongs', quantity: '1', purpose: 'Holds hot Mg ribbon or heated glassware', category: 'reactions' },
    { name: 'Tripod Stand & Wire Gauze', banglaName: 'ত্রিপদ স্ট্যান্ড', icon: 'tripod', quantity: '1', purpose: 'Supports heated beaker evenly over flame', category: 'reactions' },
    { name: 'Lab Thermometer', banglaName: 'থার্মোমিটার', icon: 'thermometer', quantity: '1', purpose: 'Tracks exothermic/endothermic ΔT in °C', category: 'reactions' },
    { name: 'Reagent Dropper', banglaName: 'ড্রপার', icon: 'dropper', quantity: '2', purpose: 'Adds AgNO₃, HCl, or NaOH dropwise', category: 'reactions' },
    { name: 'Safety Goggles', banglaName: 'নিরাপত্তা চশমা', icon: 'safety_goggles', quantity: '1', purpose: 'Protects eyes from splashes & bright Mg glare', category: 'reactions' },
  ],
};

export interface BohrElement {
  symbol: string;
  name: string;
  atomicNumber: number;
  neutrons: number;
  shells: number[];
}

export const BOHR_ELEMENTS: BohrElement[] = [
  { symbol: 'H', name: 'Hydrogen', atomicNumber: 1, neutrons: 0, shells: [1] },
  { symbol: 'He', name: 'Helium', atomicNumber: 2, neutrons: 2, shells: [2] },
  { symbol: 'C', name: 'Carbon', atomicNumber: 6, neutrons: 6, shells: [2, 4] },
  { symbol: 'N', name: 'Nitrogen', atomicNumber: 7, neutrons: 7, shells: [2, 5] },
  { symbol: 'O', name: 'Oxygen', atomicNumber: 8, neutrons: 8, shells: [2, 6] },
  { symbol: 'Na', name: 'Sodium', atomicNumber: 11, neutrons: 12, shells: [2, 8, 1] },
  { symbol: 'Mg', name: 'Magnesium', atomicNumber: 12, neutrons: 12, shells: [2, 8, 2] },
  { symbol: 'Cl', name: 'Chlorine', atomicNumber: 17, neutrons: 18, shells: [2, 8, 7] },
  { symbol: 'Ca', name: 'Calcium', atomicNumber: 20, neutrons: 20, shells: [2, 8, 8, 2] },
];

export interface MoleculeAtom {
  element: string;
  color: number;
  radius: number;
  pos: [number, number, number];
}

export interface MoleculeSpec {
  id: 'h2o' | 'co2' | 'ch4' | 'nh3' | 'nacl';
  formula: string;
  name: string;
  geometry: string;
  bondAngle: string;
  atoms: MoleculeAtom[];
  bonds: [number, number, number][]; // [a, b, order]
}

export const MOLECULES: MoleculeSpec[] = [
  {
    id: 'h2o',
    formula: 'H₂O',
    name: 'Water',
    geometry: 'Bent (Angular)',
    bondAngle: '104.5°',
    atoms: [
      { element: 'O', color: 0xdc2626, radius: 0.42, pos: [0, 0.25, 0] },
      { element: 'H', color: 0xe5e7eb, radius: 0.26, pos: [-0.92, -0.45, 0] },
      { element: 'H', color: 0xe5e7eb, radius: 0.26, pos: [0.92, -0.45, 0] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
    ],
  },
  {
    id: 'co2',
    formula: 'CO₂',
    name: 'Carbon Dioxide',
    geometry: 'Linear',
    bondAngle: '180°',
    atoms: [
      { element: 'C', color: 0x262626, radius: 0.38, pos: [0, 0, 0] },
      { element: 'O', color: 0xdc2626, radius: 0.4, pos: [-1.25, 0, 0] },
      { element: 'O', color: 0xdc2626, radius: 0.4, pos: [1.25, 0, 0] },
    ],
    bonds: [
      [0, 1, 2],
      [0, 2, 2],
    ],
  },
  {
    id: 'ch4',
    formula: 'CH₄',
    name: 'Methane',
    geometry: 'Tetrahedral',
    bondAngle: '109.5°',
    atoms: [
      { element: 'C', color: 0x262626, radius: 0.38, pos: [0, 0.15, 0] },
      { element: 'H', color: 0xe5e7eb, radius: 0.24, pos: [0.85, 1.0, 0.85] },
      { element: 'H', color: 0xe5e7eb, radius: 0.24, pos: [-0.85, 1.0, -0.85] },
      { element: 'H', color: 0xe5e7eb, radius: 0.24, pos: [-0.85, -0.7, 0.85] },
      { element: 'H', color: 0xe5e7eb, radius: 0.24, pos: [0.85, -0.7, -0.85] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
      [0, 4, 1],
    ],
  },
  {
    id: 'nh3',
    formula: 'NH₃',
    name: 'Ammonia',
    geometry: 'Trigonal Pyramidal',
    bondAngle: '107°',
    atoms: [
      { element: 'N', color: 0x2563eb, radius: 0.4, pos: [0, 0.48, 0] },
      { element: 'H', color: 0xe5e7eb, radius: 0.24, pos: [0, -0.32, 1.02] },
      { element: 'H', color: 0xe5e7eb, radius: 0.24, pos: [0.88, -0.32, -0.51] },
      { element: 'H', color: 0xe5e7eb, radius: 0.24, pos: [-0.88, -0.32, -0.51] },
    ],
    bonds: [
      [0, 1, 1],
      [0, 2, 1],
      [0, 3, 1],
    ],
  },
  {
    id: 'nacl',
    formula: 'NaCl',
    name: 'Sodium Chloride Lattice',
    geometry: 'Ionic Cubic',
    bondAngle: '90°',
    atoms: [
      { element: 'Na', color: 0x7c3aed, radius: 0.28, pos: [-0.65, -0.65, -0.65] },
      { element: 'Cl', color: 0x16a34a, radius: 0.34, pos: [0.65, -0.65, -0.65] },
      { element: 'Cl', color: 0x16a34a, radius: 0.34, pos: [-0.65, 0.65, -0.65] },
      { element: 'Na', color: 0x7c3aed, radius: 0.28, pos: [0.65, 0.65, -0.65] },
      { element: 'Cl', color: 0x16a34a, radius: 0.34, pos: [-0.65, -0.65, 0.65] },
      { element: 'Na', color: 0x7c3aed, radius: 0.28, pos: [0.65, -0.65, 0.65] },
      { element: 'Na', color: 0x7c3aed, radius: 0.28, pos: [-0.65, 0.65, 0.65] },
      { element: 'Cl', color: 0x16a34a, radius: 0.34, pos: [0.65, 0.65, 0.65] },
    ],
    bonds: [
      [0, 1, 1], [0, 2, 1], [0, 4, 1],
      [1, 3, 1], [1, 5, 1],
      [2, 3, 1], [2, 6, 1],
      [3, 7, 1],
      [4, 5, 1], [4, 6, 1],
      [5, 7, 1],
      [6, 7, 1],
    ],
  },
];
