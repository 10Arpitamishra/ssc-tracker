/**
 * SSC CGL Tier I syllabus.
 *
 * Structure: subject → chapter → topic → micro-topics.
 * `official: true` marks topics that appear in the Commission's published Tier I syllabus;
 * `official: false` marks additional preparation subdivisions that are commonly asked or
 * needed as a foundation. Micro-topics are preparation detail and are always "additional".
 *
 * IDs are derived from names, so renaming a topic changes its ID. Add new topics freely;
 * avoid renaming topics that already have progress recorded against them.
 */
import type { SyllabusChapter, SyllabusSubject, SyllabusSubjectId, SyllabusTopic } from '../lib/types';

interface RawTopic { name: string; micro: string; official: boolean }
interface RawChapter { name: string; area?: string; official: boolean; topics: RawTopic[] }

const T = (name: string, micro: string, official = true): RawTopic => ({ name, micro, official });
const X = (name: string, micro: string): RawTopic => T(name, micro, false);
const C = (name: string, topics: RawTopic[], opts: { official?: boolean; area?: string } = {}): RawChapter => ({
  name,
  topics,
  official: opts.official ?? true,
  area: opts.area,
});

export const slug = (s: string) =>
  s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// ───────────────────────────── Quantitative Aptitude ─────────────────────────────
const quant: RawChapter[] = [
  C('Number System', [
    T('Classification of numbers', 'Natural, whole, integers;Rational and irrational numbers;Prime and composite numbers;Co-primes and twin primes;Even and odd numbers'),
    T('Computation of whole numbers', 'Place value and face value;Sum of first n natural numbers;Sum of squares and cubes;Multiplication shortcuts'),
    T('Decimals and fractions', 'Conversion of recurring decimals to fractions;Comparison of fractions;Operations on decimals;Ascending and descending order'),
    T('Relationships between numbers', 'Number-based word problems;Consecutive numbers;Digit-reversal problems;Two-digit and three-digit numbers'),
    T('Divisibility rules', 'Divisibility by 2 to 19;Divisibility of large expressions;Finding missing digits'),
    T('Unit digit and last two digits', 'Cyclicity of unit digits;Unit digit of powers and products;Last two digits of powers'),
    T('Remainder theorem', 'Basic remainder rules;Negative remainders;Remainders of large powers;Fermat and Euler shortcuts'),
    T('Factors and multiples', 'Number of factors;Sum of factors;Even and odd factors;Perfect squares among factors'),
    T('HCF and LCM', 'HCF and LCM by prime factorisation;HCF and LCM of fractions;Remainder-based HCF/LCM problems;Bells and traffic-light problems'),
    X('Factorials and trailing zeros', 'Trailing zeros in n!;Highest power of a prime in n!'),
  ]),
  C('Simplification and Approximation', [
    T('Square roots and cube roots', 'Square roots by factorisation;Square roots of decimals;Cube roots;Perfect squares and cubes up to 50'),
    X('BODMAS and simplification', 'Order of operations;Vinculum and brackets;Simplifying continued fractions'),
    X('Indices and powers', 'Laws of exponents;Comparison of powers;Exponential equations'),
    X('Approximation', 'Rounding off;Approximate value calculation'),
  ]),
  C('Percentage', [
    T('Percentage basics', 'Fraction-percentage equivalents;Percentage of a quantity;Expressing one quantity as a percentage of another'),
    T('Percentage change', 'Increase and decrease;Successive percentage change;Net effect formula'),
    T('Population and depreciation', 'Population growth;Depreciation of value;Year-wise change'),
    T('Income, expenditure and savings', 'Income-expenditure-savings relationship;Price-consumption problems'),
    X('Election and examination problems', 'Votes polled and invalid votes;Pass marks and failing margin'),
  ]),
  C('Ratio and Proportion', [
    T('Ratio basics', 'Simplest form of ratio;Comparison of ratios;Compound, duplicate and triplicate ratio;Dividing a quantity in a ratio'),
    T('Proportion', 'Fourth proportional;Third proportional;Mean proportional;Continued proportion'),
    T('Partnership business', 'Simple partnership;Compound partnership;Working and sleeping partners;Profit sharing'),
    X('Variation', 'Direct variation;Inverse variation;Joint variation'),
    X('Problems on ages', 'Present-past-future ages;Ratio-based age problems'),
    X('Coins and notes', 'Number of coins in a ratio;Value-based problems'),
  ]),
  C('Averages', [
    T('Average basics', 'Average of numbers;Average of consecutive numbers;Average of first n natural, even and odd numbers'),
    T('Weighted average', 'Combined average of groups;Average of classes and sections'),
    T('Replacement and inclusion problems', 'Person replaced;New member added or removed;Wrongly recorded values'),
    X('Average speed and cricket average', 'Batting and bowling averages;Average age of family'),
  ]),
  C('Interest', [
    T('Simple interest', 'SI formula;Rate and time from SI;Amount after n years;Change in rate'),
    T('Compound interest', 'Annual compounding;Half-yearly and quarterly compounding;CI for fractional years;Effective rate'),
    T('Difference between CI and SI', 'Difference for 2 years;Difference for 3 years'),
    X('Instalments', 'Equal instalments under SI;Equal instalments under CI'),
  ]),
  C('Profit, Loss and Discount', [
    T('Profit and loss', 'Cost price and selling price;Profit and loss percentage;Overall profit or loss on two articles;Buying and selling of articles'),
    T('Discount', 'Marked price and discount;Successive discounts;Equivalent single discount;Buy X get Y offers'),
    X('Dishonest dealer', 'Faulty weights;Cheating while buying and selling'),
    X('Marked price and profit together', 'Mark-up percentage;Profit after discount'),
  ]),
  C('Mixture and Alligation', [
    T('Rule of alligation', 'Mean price;Mixing two varieties;Ratio of mixing'),
    T('Mixture problems', 'Milk and water;Alloys;Mixing of more than two quantities'),
    X('Replacement of mixture', 'Repeated removal and replacement;Final quantity formula'),
  ]),
  C('Time and Work', [
    T('Time and work basics', 'Efficiency method;LCM method;Working together and alone;Alternate days work'),
    T('Man-days and work equivalence', 'M1D1H1/W1 = M2D2H2/W2;Men, women and children'),
    X('Pipes and cisterns', 'Inlet and outlet pipes;Leakage problems'),
    X('Work and wages', 'Wages distribution according to work'),
  ]),
  C('Time, Speed and Distance', [
    T('Speed basics', 'Unit conversion km/h and m/s;Average speed;Speed ratio and time ratio'),
    T('Relative speed', 'Same and opposite direction;Meeting point problems;Chasing problems'),
    T('Problems on trains', 'Crossing a pole or platform;Two trains crossing;Train and man'),
    T('Boats and streams', 'Downstream and upstream speed;Speed of stream;Round-trip problems'),
    X('Races and circular tracks', 'Head start;Meeting on circular track'),
  ]),
  C('Algebra', [
    T('Basic algebraic identities', '(a+b)², (a−b)², a²−b²;(a+b)³ and (a−b)³;a³+b³+c³−3abc;Identities with x + 1/x'),
    T('Elementary surds', 'Rationalisation;Comparison of surds;Square root of surds'),
    T('Graphs of linear equations', 'Slope and intercepts;Area bounded by lines;Intersection of two lines;Consistency of equations'),
    T('Linear equations', 'Linear equations in one and two variables;Word problems on equations'),
    X('Polynomials and factorisation', 'Remainder theorem;Factor theorem;Value of expressions'),
    X('Maximum and minimum values', 'Max-min using identities;AM-GM inequality basics'),
  ]),
  C('Geometry', [
    X('Lines and angles', 'Parallel lines and transversals;Complementary and supplementary angles'),
    T('Triangle and its properties', 'Angle sum and exterior angle;Types of triangles;Triangle inequality;Pythagoras theorem and triplets;Angle bisector theorem'),
    T('Centres of a triangle', 'Centroid and medians;Incentre and inradius;Circumcentre and circumradius;Orthocentre'),
    T('Congruence and similarity of triangles', 'SSS, SAS, ASA, RHS rules;AA similarity;Ratio of areas of similar triangles;Basic proportionality theorem'),
    T('Quadrilaterals', 'Parallelogram, rhombus, rectangle, square;Trapezium;Cyclic quadrilateral'),
    T('Regular polygons', 'Interior and exterior angles;Number of diagonals'),
    T('Circle: chords and angles', 'Chord properties;Angles subtended by chords;Angle in a semicircle;Equal chords'),
    T('Circle: tangents', 'Tangent properties;Tangent-secant theorem;Common tangents to two circles;Direct and transverse common tangents'),
    X('Coordinate geometry', 'Distance formula;Section formula;Area of triangle with coordinates'),
  ]),
  C('Mensuration 2D', [
    T('Triangle (area and perimeter)', 'Heron’s formula;Equilateral triangle;Right-angled triangle'),
    T('Quadrilaterals (area and perimeter)', 'Rectangle and square;Parallelogram and rhombus;Trapezium'),
    T('Circle (area and perimeter)', 'Circumference and area;Sector and arc;Ring area;Semicircle'),
    T('Regular polygon (area)', 'Area of regular hexagon;Perimeter-based problems'),
  ]),
  C('Mensuration 3D', [
    T('Rectangular parallelepiped (cuboid) and cube', 'Volume;Total and lateral surface area;Diagonal'),
    T('Right circular cylinder', 'Volume;Curved and total surface area;Hollow cylinder'),
    T('Right circular cone', 'Volume;Slant height;Curved and total surface area'),
    T('Sphere and hemisphere', 'Volume;Surface area;Hollow sphere'),
    T('Right prism', 'Volume of prism;Lateral surface area'),
    T('Regular right pyramid', 'Pyramid with triangular base;Pyramid with square base;Volume and surface area'),
    X('Melting, recasting and frustum', 'Melting and recasting solids;Frustum of a cone'),
  ]),
  C('Trigonometry', [
    T('Trigonometric ratios', 'Ratios of standard angles;Reciprocal relations;Sign of ratios'),
    T('Degree and radian measures', 'Conversion between degree and radian;Angle in a clock'),
    T('Standard identities', 'sin²θ + cos²θ = 1;sec²θ − tan²θ = 1;cosec²θ − cot²θ = 1;Value-putting method'),
    T('Complementary angles', 'sin(90°−θ) relations;Product of tan values'),
    T('Heights and distances', 'Angle of elevation;Angle of depression;Two-observer problems'),
    X('Maximum and minimum of trigonometric expressions', 'a sinθ + b cosθ;Range of expressions'),
  ]),
  C('Statistics and Data Interpretation', [
    T('Histogram', 'Reading histograms;Class intervals and frequency'),
    T('Frequency polygon', 'Drawing and reading frequency polygons'),
    T('Bar diagram', 'Simple and multiple bar graphs;Percentage-based questions'),
    T('Pie chart', 'Degree and percentage pie charts;Comparison across sectors'),
    X('Tables and line graphs', 'Tabular DI;Line graph DI'),
    X('Mean, median and mode', 'Mean of grouped data;Median;Mode'),
  ]),
];

// ───────────────────────────── General Intelligence and Reasoning ─────────────────────────────
const reasoning: RawChapter[] = [
  C('Analogy', [
    T('Semantic analogy', 'Word relationships;Worker-tool, product-raw material;Country-capital pairs'),
    T('Symbolic and number analogy', 'Number pairs;Square and cube relations;Operations-based pairs'),
    T('Figural analogy', 'Rotation pattern;Addition and deletion of elements'),
    X('Letter analogy', 'Letter position shifts;Opposite letters'),
  ]),
  C('Classification', [
    T('Semantic classification', 'Odd word out;Category-based grouping'),
    T('Symbolic and number classification', 'Odd number out;Number pairs classification'),
    T('Figural classification', 'Odd figure out;Pattern-based grouping'),
    X('Letter classification', 'Odd letter cluster'),
  ]),
  C('Series', [
    T('Semantic series', 'Logical sequence of words;Meaningful order'),
    T('Number series', 'Difference series;Ratio series;Mixed series;Wrong number in series'),
    X('Letter and alphanumeric series', 'Letter series;Alphanumeric series;Continuous pattern series'),
    T('Figural series', 'Next figure in series;Rotation and movement patterns'),
    X('Missing number in figures', 'Number in matrix;Number in circle/triangle'),
  ]),
  C('Coding and Decoding', [
    T('Letter coding', 'Shifting letters;Reverse coding;Opposite letter coding'),
    T('Number coding', 'Letter to number;Sum of positions'),
    X('Substitution coding', 'Word substitution;Symbol substitution'),
    T('Small and capital letter coding', 'Coding with case changes;Classification of mixed letters and numbers'),
    X('Sentence (word-to-code) coding', 'Common word method;Code elimination'),
  ]),
  C('Numerical and Symbolic Operations', [
    T('Numerical operations', 'Mathematical operations;Balancing equations'),
    T('Symbolic operations', 'Sign interchange;Symbol-based inequalities'),
    X('Number and symbol arrangement', 'Position-based questions in a sequence'),
  ]),
  C('Space Orientation and Visualisation', [
    T('Space orientation', 'Direction sense;Shadow problems;Distance and displacement'),
    T('Space visualisation', 'Cube and dice;Counting cubes;Assembling pieces'),
    X('Mirror and water images', 'Mirror image of letters and figures;Water image;Clock mirror image'),
  ]),
  C('Venn Diagrams', [
    T('Venn diagram relations', 'Logical Venn diagrams;Identifying relationships'),
    X('Venn diagram counting', 'Region-based counting;Set problems'),
  ]),
  C('Drawing Inferences', [
    T('Drawing inferences', 'Statement and conclusion;Statement and assumption'),
    X('Syllogism', 'All, some, no statements;Possibility cases'),
    X('Cause and effect / course of action', 'Cause-effect pairs;Course of action'),
  ]),
  C('Figure Folding and Completion', [
    T('Punched hole and paper folding', 'Single fold;Multiple folds;Unfolding pattern'),
    T('Pattern folding and unfolding', 'Paper cutting;Unfolding pattern'),
    T('Figural pattern completion', 'Complete the figure;Missing part of a pattern'),
    T('Embedded figures', 'Finding hidden figure;Figure inside complex figure'),
    X('Counting of figures', 'Triangles, squares and rectangles;Lines in a figure'),
  ]),
  C('Word Building', [
    T('Word building', 'Forming words from letters;Words not formable'),
    X('Dictionary order', 'Arranging words in dictionary order'),
  ]),
  C('Indexing and Matching', [
    T('Indexing', 'Matrix-based letter indexing;Row-column coding'),
    T('Address matching', 'Exact match;Identifying differences'),
    T('Date and city matching', 'Matching records;Finding mismatches'),
    T('Classification of centre codes and roll numbers', 'Code classification;Roll number grouping'),
  ]),
  C('Problem Solving and Trends', [
    T('Problem solving', 'Logical puzzles;Data sufficiency basics'),
    T('Trends', 'Number trends;Pattern continuation'),
    X('Order and ranking', 'Position from left and right;Ranking in class'),
    X('Seating arrangement', 'Linear arrangement;Circular arrangement'),
    X('Blood relations', 'Family tree;Coded blood relations'),
    X('Clock and calendar', 'Angle between hands;Odd days;Day of the week'),
    X('Age and number-based reasoning', 'Age puzzles;Number puzzles'),
  ]),
  C('Critical, Emotional and Social Intelligence', [
    T('Critical thinking', 'Arguments;Statements and courses of action'),
    T('Emotional intelligence', 'Situation-based responses'),
    T('Social intelligence', 'Social situation questions'),
  ]),
];

// ───────────────────────────── English Comprehension ─────────────────────────────
const english: RawChapter[] = [
  C('Grammar Foundation', [
    X('Nouns', 'Countable and uncountable;Collective nouns;Number and gender'),
    X('Pronouns', 'Personal, relative, reflexive pronouns;Pronoun agreement'),
    X('Adjectives and degrees of comparison', 'Order of adjectives;Comparatives and superlatives'),
    X('Adverbs', 'Position of adverbs;Adverbs of degree'),
    X('Verbs and tenses', 'Twelve tenses;Sequence of tenses;Irregular verbs'),
    X('Subject-verb agreement', 'Either/neither, each/every;Collective subjects'),
    X('Articles', 'Use of a, an, the;Omission of articles'),
    X('Prepositions', 'Prepositions of time and place;Fixed prepositions'),
    X('Conjunctions', 'Correlative conjunctions;Coordinating and subordinating'),
    X('Modals, non-finites and conditionals', 'Modals;Gerunds, infinitives, participles;Conditional sentences'),
  ], { official: false }),
  C('Spot the Error', [
    T('Spot the error', 'Noun and pronoun errors;Verb and tense errors;Preposition and article errors;Adjective and adverb errors;No-error cases'),
  ]),
  C('Fill in the Blanks', [
    T('Fill in the blanks', 'Grammar-based blanks;Vocabulary-based blanks;Preposition blanks'),
  ]),
  C('Vocabulary', [
    T('Synonyms and homonyms', 'Common synonyms;Homonyms and homophones;Context-based meaning'),
    T('Antonyms', 'Common antonyms;Prefix-based antonyms'),
    T('Spellings and detecting mis-spelt words', 'Commonly misspelt words;Correctly spelt word'),
    T('Idioms and phrases', 'Meaning of idioms;Usage in sentences'),
    T('One word substitution', 'Persons, places, studies;Government and religion terms'),
    X('Phrasal verbs', 'Common phrasal verbs;Meaning in context'),
  ]),
  C('Sentence Improvement', [
    T('Improvement of sentences', 'Tense correction;Phrase replacement;No improvement cases'),
  ]),
  C('Voice and Narration', [
    T('Active and passive voice', 'Tense-wise conversion;Imperative and interrogative sentences'),
    T('Direct and indirect narration', 'Reporting verbs;Tense change;Questions and commands'),
  ]),
  C('Sentence Arrangement', [
    T('Shuffling of sentence parts', 'Arranging parts of a sentence;Using connectors'),
    T('Shuffling of sentences in a passage', 'Para jumbles;Opening and closing sentences'),
  ]),
  C('Cloze and Comprehension', [
    T('Cloze passage', 'Grammar-based cloze;Vocabulary-based cloze'),
    T('Comprehension passage', 'Main idea;Inference questions;Vocabulary in context;Tone of passage'),
  ]),
];

// ───────────────────────────── General Awareness ─────────────────────────────
const H = 'History', AC = 'Art and Culture', G = 'Geography', P = 'Polity', E = 'Economics',
  PH = 'Physics', CH = 'Chemistry', B = 'Biology', ENV = 'Environment', ST = 'Science and Technology',
  CA = 'Current Affairs', SG = 'Static GK';

const ga: RawChapter[] = [
  // History
  C('Ancient History', [
    T('Prehistoric period and Indus Valley Civilisation', 'Stone ages;Harappan sites and discoverers;Town planning;Trade and religion'),
    T('Vedic period', 'Rigvedic and later Vedic age;Vedas, Upanishads;Society and polity'),
    T('Mahajanapadas, Buddhism and Jainism', 'Sixteen Mahajanapadas;Life and teachings of Buddha;Buddhist councils;Tirthankaras and Jain councils'),
    T('Mauryan Empire', 'Chandragupta Maurya;Ashoka and his edicts;Mauryan administration'),
    T('Post-Mauryan and Gupta period', 'Shungas, Kushanas, Satavahanas;Gupta rulers;Gupta art and science'),
    X('Sangam age and South Indian kingdoms', 'Cheras, Cholas, Pandyas;Pallavas and Chalukyas'),
  ], { area: H }),
  C('Medieval History', [
    T('Early medieval India', 'Rajputs;Palas, Pratiharas, Rashtrakutas;Cholas'),
    T('Delhi Sultanate', 'Slave dynasty;Khiljis and Tughlaqs;Sayyids and Lodis;Administration'),
    T('Vijayanagara and Bahmani kingdoms', 'Krishnadeva Raya;Battle of Talikota'),
    T('Mughal Empire', 'Babur to Aurangzeb;Battles;Mansabdari;Mughal architecture'),
    X('Marathas and later Mughals', 'Shivaji;Peshwas;Battles of Panipat'),
    T('Bhakti and Sufi movements', 'Bhakti saints;Sufi orders and saints'),
  ], { area: H }),
  C('Modern History', [
    T('Advent of Europeans', 'Portuguese, Dutch, English, French;Carnatic wars'),
    T('British expansion and Governors-General', 'Battles of Plassey and Buxar;Anglo-Mysore, Maratha, Sikh wars;Governors-General and Viceroys;Doctrine of Lapse, Subsidiary Alliance'),
    T('Revolt of 1857', 'Causes;Leaders and centres;Consequences'),
    T('Socio-religious reform movements', 'Brahmo Samaj;Arya Samaj;Reformers and their works'),
    T('Indian National Congress and early nationalism', 'Formation of INC;Moderates and extremists;Partition of Bengal and Swadeshi;INC sessions and presidents'),
    T('Gandhian era', 'Champaran, Kheda, Ahmedabad;Non-Cooperation;Civil Disobedience and Dandi;Quit India'),
    X('Revolutionary movements', 'Ghadar party;HSRA, Bhagat Singh;INA and Subhas Chandra Bose'),
    T('Constitutional developments and independence', 'Regulating Act to Act of 1935;Simon Commission, Round Table Conferences;Cabinet Mission, Mountbatten Plan;Partition and integration of states'),
  ], { area: H }),
  // Art & culture
  C('Indian Art and Culture', [
    T('Classical dances', 'Eight classical dances and states;Famous exponents'),
    T('Folk dances', 'State-wise folk dances;Tribal dances'),
    T('Music and musical instruments', 'Hindustani and Carnatic music;Instruments and exponents;Gharanas'),
    T('Architecture and sculpture', 'Temple styles: Nagara, Dravida, Vesara;Indo-Islamic architecture;Famous monuments and builders'),
    T('Paintings', 'Mural traditions;Miniature schools;Folk paintings'),
    T('Fairs and festivals', 'State-wise festivals;Religious festivals;Harvest festivals'),
    X('Literature and languages', 'Classical languages;Eighth Schedule languages;Ancient texts and authors'),
  ], { area: AC }),
  // Geography
  C('Physical Geography', [
    T('Universe and solar system', 'Planets and their features;Earth motions;Latitudes and longitudes;Time zones'),
    T('Interior of earth and rocks', 'Layers of earth;Types of rocks;Earthquakes and volcanoes'),
    T('Landforms', 'Mountains, plateaus, plains;Agents of erosion'),
    T('Atmosphere and climate', 'Layers of atmosphere;Pressure belts and winds;Cyclones;Climate types'),
    T('Hydrosphere', 'Ocean currents;Tides;Ocean relief'),
  ], { area: G }),
  C('Indian Geography', [
    T('Location and physiography of India', 'Neighbours and borders;Himalayas;Northern plains;Peninsular plateau;Coastal plains and islands'),
    T('Rivers and drainage system', 'Himalayan rivers;Peninsular rivers;Tributaries and origins'),
    T('Climate and monsoon', 'Monsoon mechanism;Seasons;Rainfall distribution'),
    T('Soils and natural vegetation', 'Soil types and regions;Forest types'),
    T('Agriculture', 'Crops and seasons;Leading producing states;Revolutions in agriculture'),
    T('Minerals, energy and industries', 'Mineral distribution;Power plants;Major industries and locations'),
    X('Transport, population and census', 'Railways, roads, ports;Census highlights'),
  ], { area: G }),
  C('World Geography', [
    T('Continents and countries', 'Major physical features;Boundary lines'),
    X('Major rivers, lakes, deserts and straits', 'Longest rivers;Largest lakes;Deserts;Important straits'),
    X('Grasslands and tribes of the world', 'Grasslands;Tribes'),
  ], { area: G }),
  // Polity
  C('Constitution of India', [
    T('Making of the Constitution', 'Constituent Assembly;Committees;Sources of the Constitution'),
    T('Preamble, Parts and Schedules', 'Preamble keywords;Parts and articles;Twelve schedules'),
    T('Fundamental Rights', 'Articles 12–35;Writs'),
    T('Directive Principles and Fundamental Duties', 'DPSP classification;Fundamental Duties (Article 51A)'),
    T('Constitutional amendments', 'Amendment procedure;Important amendments'),
    X('Emergency provisions and centre-state relations', 'National, state, financial emergency;Legislative and financial relations'),
  ], { area: P }),
  C('Governance', [
    T('Union executive', 'President;Vice-President;Prime Minister and Council of Ministers;Attorney General'),
    T('Parliament', 'Lok Sabha and Rajya Sabha;Speaker;Bills and sessions;Parliamentary committees'),
    T('Judiciary', 'Supreme Court;High Courts;Judicial review'),
    T('State government', 'Governor;Chief Minister;State legislature'),
    T('Local government', 'Panchayati Raj (73rd amendment);Municipalities (74th amendment)'),
    T('Constitutional and statutory bodies', 'Election Commission;CAG;UPSC;Finance Commission;NHRC, CVC'),
  ], { area: P }),
  // Economics
  C('Indian Economy', [
    T('Basic economic concepts', 'Micro and macro economics;Demand and supply;Types of economies'),
    T('National income', 'GDP, GNP, NDP;Methods of calculation;Sectors of economy'),
    T('Planning and NITI Aayog', 'Five-year plans;NITI Aayog'),
    T('Money, banking and RBI', 'Functions of money;Types of banks;RBI and monetary policy tools'),
    T('Inflation', 'Types of inflation;WPI and CPI'),
    T('Budget, fiscal policy and taxation', 'Budget components;Fiscal deficit;Direct and indirect taxes;GST'),
    X('Poverty, unemployment and schemes', 'Poverty lines;Types of unemployment;Major government schemes'),
    X('International economic organisations', 'IMF, World Bank, WTO;BRICS bank, AIIB'),
  ], { area: E }),
  // Physics
  C('Physics', [
    T('Units and measurements', 'SI units;Measuring instruments;Dimensions'),
    T('Motion and laws of motion', 'Speed, velocity, acceleration;Newton’s laws;Momentum'),
    T('Work, energy and power', 'Work-energy theorem;Forms of energy;Power units'),
    T('Gravitation', 'Universal law;Acceleration due to gravity;Satellites and escape velocity'),
    T('Properties of matter', 'Pressure and buoyancy;Surface tension;Viscosity'),
    T('Heat and thermodynamics', 'Temperature scales;Transfer of heat;Specific heat'),
    T('Sound', 'Nature of sound;Speed of sound;Echo and ultrasound'),
    T('Light', 'Reflection and mirrors;Refraction and lenses;Human eye and defects;Dispersion'),
    T('Electricity and magnetism', 'Ohm’s law;Resistance;Electric power;Magnetic effects'),
    X('Modern physics and inventions', 'Nuclear fission and fusion;Semiconductors;Inventions and inventors'),
  ], { area: PH }),
  // Chemistry
  C('Chemistry', [
    T('Matter and its states', 'States of matter;Mixtures and compounds;Separation methods'),
    T('Atomic structure', 'Subatomic particles;Atomic models;Isotopes and isobars'),
    T('Periodic table', 'Periodic trends;Groups and periods'),
    T('Chemical bonding and reactions', 'Ionic and covalent bonds;Types of reactions;Oxidation and reduction'),
    T('Acids, bases and salts', 'pH scale;Indicators;Common salts and uses'),
    T('Metals and non-metals', 'Properties;Ores and metallurgy;Alloys'),
    T('Carbon and its compounds', 'Allotropes of carbon;Hydrocarbons;Functional groups'),
    X('Chemistry in everyday life', 'Polymers and plastics;Soaps and detergents;Fertilisers, cement and glass;Common chemical names and formulas'),
  ], { area: CH }),
  // Biology
  C('Biology', [
    T('Cell and tissues', 'Cell organelles;Cell division;Plant and animal tissues'),
    T('Classification of living organisms', 'Five-kingdom classification;Plant and animal kingdoms'),
    T('Human digestive and respiratory systems', 'Digestive organs and enzymes;Respiration'),
    T('Human circulatory and excretory systems', 'Heart and blood;Blood groups;Kidneys'),
    T('Nervous and endocrine systems', 'Brain and nerves;Glands and hormones'),
    T('Nutrition, vitamins and deficiency diseases', 'Nutrients;Vitamins and minerals;Deficiency diseases'),
    T('Human diseases', 'Bacterial, viral, protozoan diseases;Vaccines'),
    X('Plant physiology', 'Photosynthesis;Plant hormones;Transpiration'),
    X('Genetics and reproduction', 'Mendel’s laws;DNA and chromosomes;Reproduction'),
  ], { area: B }),
  // Environment
  C('Environment and Ecology', [
    T('Ecology and ecosystem', 'Food chain and web;Ecological pyramids;Biogeochemical cycles'),
    T('Biodiversity and conservation', 'National parks;Biosphere reserves;Tiger reserves;Ramsar sites'),
    T('Pollution', 'Air, water, soil, noise pollution;Pollutants and effects'),
    T('Climate change and conventions', 'Greenhouse effect;Ozone depletion;UNFCCC, Kyoto, Paris, Montreal'),
    X('Environmental organisations and laws', 'IUCN Red List;Environment protection acts'),
  ], { area: ENV }),
  // Science & technology
  C('Science and Technology', [
    T('Space programme', 'ISRO missions;Launch vehicles;Satellites'),
    T('Defence technology', 'Missiles;Defence research organisations'),
    T('Computers and IT', 'Computer basics;Abbreviations;Internet and networking'),
    X('Nuclear and energy programme', 'Nuclear reactors;Renewable energy'),
    X('Biotechnology applications', 'GM crops;Vaccines and diagnostics'),
  ], { area: ST }),
  // Current affairs
  C('Current Affairs', [
    T('National affairs', 'Government policies and schemes;Bills and acts;Appointments'),
    T('International affairs', 'Summits and conferences;Bilateral agreements;International organisations'),
    T('Economy and business news', 'Budget and economic survey;RBI announcements'),
    T('Sports events', 'Tournaments and winners;Olympics and Asian Games'),
    T('Awards and honours (current)', 'National and international awards this year'),
    X('Reports, indices and rankings', 'Global indices;India’s rank'),
    X('Defence exercises and science news', 'Joint military exercises;Recent scientific developments'),
    X('Obituaries and books', 'Notable obituaries;Recently released books'),
  ], { area: CA }),
  // Static GK (tracked separately as its own daily target)
  C('Countries, Capitals and Currencies', [
    T('Countries and capitals: Asia', 'Neighbouring countries of India;South-East and West Asia', false),
    T('Countries and capitals: Europe and Africa', 'European capitals;African capitals', false),
    T('Countries and capitals: Americas and Oceania', 'North and South America;Oceania', false),
    T('Currencies of the world', 'Currencies of neighbours;Major world currencies', false),
  ], { area: SG }),
  C('National Symbols', [
    T('National symbols of India', 'Flag, emblem, anthem, song;National animal, bird, flower, tree;National calendar', false),
    X('Symbols of other countries', 'National symbols of major countries'),
  ], { area: SG }),
  C('Important Days', [
    T('National important days', 'Month-wise national days', false),
    T('International important days', 'UN days and themes', false),
  ], { area: SG }),
  C('Books and Authors', [
    T('Classic and ancient books', 'Ancient and medieval texts and authors', false),
    T('Modern books and autobiographies', 'Autobiographies;Recently released books', false),
  ], { area: SG }),
  C('Awards', [
    T('National awards', 'Bharat Ratna;Padma awards;Gallantry awards', false),
    T('International awards', 'Nobel Prize;Booker;Ramon Magsaysay', false),
    T('Sports, film and literary awards', 'Khel Ratna, Arjuna, Dronacharya;Dadasaheb Phalke;Jnanpith and Sahitya Akademi', false),
  ], { area: SG }),
  C('Sports and Trophies', [
    T('Trophies and cups', 'Cricket, football, hockey trophies;Domestic tournaments', false),
    T('Sports terms, players and venues', 'Terms associated with sports;Number of players;Famous stadiums', false),
  ], { area: SG }),
  C('Dances, Festivals and Musical Instruments', [
    T('Dances and festivals by state', 'State-wise dances;State-wise festivals', false),
    T('Musical instruments and exponents', 'String, wind, percussion instruments;Famous players', false),
  ], { area: SG }),
  C('Organisations and Headquarters', [
    T('International organisations and headquarters', 'UN bodies;Regional groupings;Founding years', false),
    T('Indian organisations and headquarters', 'Statutory and regulatory bodies;Research institutes', false),
  ], { area: SG }),
  C('UNESCO Heritage Sites', [
    T('UNESCO World Heritage Sites in India', 'Cultural sites;Natural and mixed sites;Recent additions', false),
  ], { area: SG }),
  C('Rivers, Dams and Lakes', [
    T('Rivers and cities on their banks', 'River-city pairs;River origins', false),
    T('Dams and lakes of India', 'Major dams and rivers;Important lakes', false),
  ], { area: SG }),
  C('Important Personalities', [
    T('Freedom fighters and leaders', 'Titles and nicknames;Contributions', false),
    T('Scientists, reformers and sportspersons', 'Indian scientists;Social reformers;Sports legends', false),
  ], { area: SG }),
  C('Other Static Facts', [
    T('Firsts in India and the world', 'First Indian to achieve;First woman achievers', false),
    T('Largest, longest and highest', 'Superlatives in India;Superlatives in the world', false),
    T('Nicknames of places and other facts', 'Cities and their nicknames;Miscellaneous exam facts', false),
  ], { area: SG }),
];

const raw: Record<SyllabusSubjectId, { name: string; chapters: RawChapter[] }> = {
  quant: { name: 'Quantitative Aptitude', chapters: quant },
  reasoning: { name: 'General Intelligence and Reasoning', chapters: reasoning },
  english: { name: 'English Comprehension', chapters: english },
  ga: { name: 'General Awareness', chapters: ga },
};

function build(): SyllabusSubject[] {
  return (Object.keys(raw) as SyllabusSubjectId[]).map((sid) => ({
    id: sid,
    name: raw[sid].name,
    chapters: raw[sid].chapters.map((c): SyllabusChapter => {
      const cid = `${sid}.${slug(c.name)}`;
      return {
        id: cid,
        name: c.name,
        area: c.area,
        official: c.official,
        subjectId: sid,
        topics: c.topics.map((t): SyllabusTopic => ({
          id: `${cid}.${slug(t.name)}`,
          name: t.name,
          official: t.official && c.official,
          micro: t.micro.split(';').map((m) => m.trim()).filter(Boolean),
          chapterId: cid,
          subjectId: sid,
        })),
      };
    }),
  }));
}

export const SYLLABUS: SyllabusSubject[] = build();

export const GA_AREAS = [H, P, G, E, PH, CH, B, ENV, AC, ST, CA, SG];
export const STATIC_GK_AREA = SG;
