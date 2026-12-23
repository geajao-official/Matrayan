export interface FormulaItem {
  id: string;
  category: 'algebra' | 'geometry' | 'trigonometry' | 'physics' | 'chemistry';
  title: string;
  latexText: string;
  description: string;
}

export const FORMULA_BANK: FormulaItem[] = [
  // Algebra (বীজগণিত)
  {
    id: 'f-alg-1',
    category: 'algebra',
    title: '(a + b)²',
    latexText: '(a + b)² = a² + 2ab + b²',
    description: 'দ্বিপদী বর্গের সূত্র (বর্গ নির্ণয়)'
  },
  {
    id: 'f-alg-2',
    category: 'algebra',
    title: '(a - b)²',
    latexText: '(a - b)² = a² - 2ab + b²',
    description: 'দ্বিপদী বিয়োগের বর্গ'
  },
  {
    id: 'f-alg-3',
    category: 'algebra',
    title: 'a² - b²',
    latexText: 'a² - b² = (a + b)(a - b)',
    description: 'বর্গের অন্তর বা উৎপাদকের সূত্র'
  },
  {
    id: 'f-alg-4',
    category: 'algebra',
    title: '(a + b)³',
    latexText: '(a + b)³ = a³ + 3a²b + 3ab² + b³',
    description: 'দ্বিপদী ঘনের সূত্র'
  },
  {
    id: 'f-alg-5',
    category: 'algebra',
    title: 'দ্বিঘাত সমীকরণ',
    latexText: 'x = (-b ± √(b² - 4ac)) / (2a)',
    description: 'ax² + bx + c = 0 এর সমাধান'
  },

  // Geometry & Trigonometry (জ্যামিতি ও ত্রিকোণমিতি)
  {
    id: 'f-geo-1',
    category: 'geometry',
    title: 'পিথাগোরাসের সূত্র',
    latexText: 'c² = a² + b² (সমকোণী ত্রিভুজ)',
    description: 'অতিভুজ² = লম্ব² + ভূমি²'
  },
  {
    id: 'f-geo-2',
    category: 'geometry',
    title: 'বৃত্তের ক্ষেত্রফল',
    latexText: 'Area = πr², পরিধি = 2πr',
    description: 'ব্যাসার্ধ r হলে ক্ষেত্রফল ও পরিধি'
  },
  {
    id: 'f-trig-1',
    category: 'trigonometry',
    title: 'মৌলিক অভেদ',
    latexText: 'sin²θ + cos²θ = 1',
    description: 'ত্রিকোণমিতির প্রধান পিথাগোরিয়ান অভেদ'
  },
  {
    id: 'f-trig-2',
    category: 'trigonometry',
    title: 'sec²θ - tan²θ',
    latexText: 'sec²θ - tan²θ = 1, cosec²θ - cot²θ = 1',
    description: 'ত্রিকোণমিতিক সম্পর্ক'
  },

  // Physics (পদার্থবিজ্ঞান)
  {
    id: 'f-phy-1',
    category: 'physics',
    title: 'নিউটনের ২য় সূত্র',
    latexText: 'F = m · a',
    description: 'প্রযুক্ত বল = ভর × ত্বরণ'
  },
  {
    id: 'f-phy-2',
    category: 'physics',
    title: 'গতির ১ম সমীকরণ',
    latexText: 'v = u + at',
    description: 'শেষ বেগ = আদি বেগ + (ত্বরণ × সময়)'
  },
  {
    id: 'f-phy-3',
    category: 'physics',
    title: 'গতির দূরত্ব সমীকরণ',
    latexText: 's = ut + (1/2)at²',
    description: 'অতিক্রান্ত দূরত্বের হিসাব'
  },
  {
    id: 'f-phy-4',
    category: 'physics',
    title: 'গতিশক্তি ও বিভব শক্তি',
    latexText: 'E_k = (1/2)mv², E_p = mgh',
    description: 'যান্ত্রিক শক্তির রূপ'
  },
  {
    id: 'f-phy-5',
    category: 'physics',
    title: 'মহাকর্ষ সূত্র',
    latexText: 'F = G · (m₁ · m₂) / d²',
    description: 'নিউটনের সার্বজনীন মহাকর্ষ বল'
  },

  // Chemistry (রসায়ন)
  {
    id: 'f-chem-1',
    category: 'chemistry',
    title: 'মোলের গণনা',
    latexText: 'n = w/M = V/22.4 = N/(6.023×10²³)',
    description: 'মোল সংখ্যার সূত্রাবলী'
  },
  {
    id: 'f-chem-2',
    category: 'chemistry',
    title: 'আদর্শ গ্যাস সমীকরণ',
    latexText: 'PV = nRT',
    description: 'চাপ, আয়তন ও তাপমাত্রার সম্পর্ক'
  }
];
