export interface Subject {
  id: string;
  name: string;
  code: string;
  credits: number;
  type: "Theory" | "Lab" | "Project" | "Elective" | "Other";
}

export const semesterSubjects: Record<number, Subject[]> = {
  1: [
    { id: "s1-1", name: "Engineering Mathematics I", code: "CSE101", credits: 4, type: "Theory" },
    { id: "s1-2", name: "Engineering Physics", code: "CSE102", credits: 3, type: "Theory" },
    { id: "s1-3", name: "Engineering Chemistry", code: "CSE103", credits: 3, type: "Theory" },
    { id: "s1-4", name: "Programming in C", code: "CSE104", credits: 3, type: "Theory" },
    { id: "s1-5", name: "Basic Electrical Engineering", code: "CSE105", credits: 3, type: "Theory" },
    { id: "s1-6", name: "Engineering Mechanics", code: "CSE106", credits: 3, type: "Theory" },
    { id: "s1-7", name: "Communicative English", code: "CSE107", credits: 2, type: "Other" },
    { id: "s1-8", name: "Engineering Graphics", code: "CSE108", credits: 2, type: "Other" },
    { id: "s1-9", name: "C Programming Lab", code: "CSE109L", credits: 1, type: "Lab" },
    { id: "s1-10", name: "Physics/Chemistry Lab", code: "CSE110L", credits: 1, type: "Lab" }
  ],

  2: [
    { id: "s2-1", name: "Engineering Mathematics II", code: "CSE201", credits: 4, type: "Theory" },
    { id: "s2-2", name: "Data Structures", code: "CSE202", credits: 4, type: "Theory" },
    { id: "s2-3", name: "Digital Logic Design", code: "CSE203", credits: 3, type: "Theory" },
    { id: "s2-4", name: "Object Oriented Programming", code: "CSE204", credits: 3, type: "Theory" },
    { id: "s2-5", name: "Basic Electronics", code: "CSE205", credits: 3, type: "Theory" },
    { id: "s2-6", name: "Environmental Studies", code: "CSE206", credits: 2, type: "Other" },
    { id: "s2-7", name: "Professional Communication", code: "CSE207", credits: 2, type: "Other" },
    { id: "s2-8", name: "Data Structures Lab", code: "CSE208L", credits: 1, type: "Lab" },
    { id: "s2-9", name: "Digital Logic Lab", code: "CSE209L", credits: 1, type: "Lab" },
    { id: "s2-10", name: "Object Oriented Programming Lab", code: "CSE210L", credits: 1, type: "Lab" }
  ],

  3: [
    { id: "s3-1", name: "Engineering Mathematics III", code: "CSE301", credits: 3, type: "Theory" },
    { id: "s3-2", name: "Discrete Mathematical Structures", code: "CSE302", credits: 3, type: "Theory" },
    { id: "s3-3", name: "Computer Organization", code: "CSE303", credits: 3, type: "Theory" },
    { id: "s3-4", name: "Design and Analysis of Algorithms", code: "CSE304", credits: 4, type: "Theory" },
    { id: "s3-5", name: "Database Management Systems", code: "CSE305", credits: 3, type: "Theory" },
    { id: "s3-6", name: "Operating Systems", code: "CSE306", credits: 3, type: "Theory" },
    { id: "s3-7", name: "Python Programming", code: "CSE307", credits: 3, type: "Theory" },
    { id: "s3-8", name: "DBMS Lab", code: "CSE308L", credits: 1, type: "Lab" },
    { id: "s3-9", name: "Python Programming Lab", code: "CSE309L", credits: 1, type: "Lab" },
    { id: "s3-10", name: "Operating Systems Lab", code: "CSE310L", credits: 1, type: "Lab" }
  ],

  4: [
    { id: "s4-1", name: "Analysis and Design of Algorithms", code: "CSE401", credits: 3, type: "Theory" },
    { id: "s4-2", name: "Computer Networks", code: "CSE402", credits: 3, type: "Theory" },
    { id: "s4-3", name: "Software Engineering", code: "CSE403", credits: 3, type: "Theory" },
    { id: "s4-4", name: "Microprocessors", code: "CSE404", credits: 3, type: "Theory" },
    { id: "s4-5", name: "Theory of Computation", code: "CSE405", credits: 3, type: "Theory" },
    { id: "s4-6", name: "Java Programming", code: "CSE406", credits: 3, type: "Theory" },
    { id: "s4-7", name: "Web Technology", code: "CSE407", credits: 3, type: "Theory" },
    { id: "s4-8", name: "Computer Networks Lab", code: "CSE408L", credits: 1, type: "Lab" },
    { id: "s4-9", name: "Java Programming Lab", code: "CSE409L", credits: 1, type: "Lab" },
    { id: "s4-10", name: "Web Technology Lab", code: "CSE410L", credits: 1, type: "Lab" }
  ],

  5: [
    { id: "s5-1", name: "Artificial Intelligence", code: "CSE501", credits: 3, type: "Theory" },
    { id: "s5-2", name: "Machine Learning", code: "CSE502", credits: 3, type: "Theory" },
    { id: "s5-3", name: "Cloud Computing", code: "CSE503", credits: 3, type: "Theory" },
    { id: "s5-4", name: "Compiler Design", code: "CSE504", credits: 3, type: "Theory" },
    { id: "s5-5", name: "Computer Graphics", code: "CSE505", credits: 3, type: "Theory" },
    { id: "s5-6", name: "Full Stack Development", code: "CSE506", credits: 3, type: "Theory" },
    { id: "s5-7", name: "Software Testing", code: "CSE507", credits: 3, type: "Theory" },
    { id: "s5-8", name: "AI and ML Lab", code: "CSE508L", credits: 1, type: "Lab" },
    { id: "s5-9", name: "Full Stack Development Lab", code: "CSE509L", credits: 1, type: "Lab" },
    { id: "s5-10", name: "Mini Project", code: "CSE510P", credits: 2, type: "Project" }
  ],

  6: [
    { id: "s6-1", name: "Deep Learning", code: "CSE601", credits: 3, type: "Theory" },
    { id: "s6-2", name: "Big Data Analytics", code: "CSE602", credits: 3, type: "Theory" },
    { id: "s6-3", name: "Cyber Security", code: "CSE603", credits: 3, type: "Theory" },
    { id: "s6-4", name: "Mobile Application Development", code: "CSE604", credits: 3, type: "Theory" },
    { id: "s6-5", name: "Internet of Things", code: "CSE605", credits: 3, type: "Theory" },
    { id: "s6-6", name: "Data Science", code: "CSE606", credits: 3, type: "Theory" },
    { id: "s6-7", name: "DevOps", code: "CSE607", credits: 3, type: "Theory" },
    { id: "s6-8", name: "Deep Learning Lab", code: "CSE608L", credits: 1, type: "Lab" },
    { id: "s6-9", name: "Mobile Application Lab", code: "CSE609L", credits: 1, type: "Lab" },
    { id: "s6-10", name: "Major Project Phase I", code: "CSE610P", credits: 2, type: "Project" }
  ],

  7: [
    { id: "s7-1", name: "Natural Language Processing", code: "CSE701", credits: 3, type: "Theory" },
    { id: "s7-2", name: "Blockchain Technology", code: "CSE702", credits: 3, type: "Theory" },
    { id: "s7-3", name: "Advanced Computer Networks", code: "CSE703", credits: 3, type: "Theory" },
    { id: "s7-4", name: "Information Security", code: "CSE704", credits: 3, type: "Theory" },
    { id: "s7-5", name: "Computer Vision", code: "CSE705", credits: 3, type: "Theory" },
    { id: "s7-6", name: "Generative AI", code: "CSE706", credits: 3, type: "Theory" },
    { id: "s7-7", name: "Elective I", code: "CSE707E", credits: 3, type: "Elective" },
    { id: "s7-8", name: "Internship", code: "CSE708I", credits: 2, type: "Other" },
    { id: "s7-9", name: "Project Phase II", code: "CSE709P", credits: 3, type: "Project" },
    { id: "s7-10", name: "Technical Seminar", code: "CSE710S", credits: 1, type: "Other" }
  ],

  8: [
    { id: "s8-1", name: "Advanced Artificial Intelligence", code: "CSE801", credits: 3, type: "Theory" },
    { id: "s8-2", name: "Advanced Cloud Computing", code: "CSE802", credits: 3, type: "Theory" },
    { id: "s8-3", name: "Data Mining", code: "CSE803", credits: 3, type: "Theory" },
    { id: "s8-4", name: "Distributed Systems", code: "CSE804", credits: 3, type: "Theory" },
    { id: "s8-5", name: "Ethical Hacking", code: "CSE805", credits: 3, type: "Theory" },
    { id: "s8-6", name: "Elective II", code: "CSE806E", credits: 3, type: "Elective" },
    { id: "s8-7", name: "Elective III", code: "CSE807E", credits: 3, type: "Elective" },
    { id: "s8-8", name: "Major Project Phase III", code: "CSE808P", credits: 4, type: "Project" },
    { id: "s8-9", name: "Entrepreneurship Development", code: "CSE809", credits: 2, type: "Other" },
    { id: "s8-10", name: "Professional Ethics", code: "CSE810", credits: 2, type: "Other" }
  ]
};
