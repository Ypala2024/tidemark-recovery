// Real rows from 13 Dec 2026 (DR-4957-FL). One disaster, different help per county.
const rows = [
  { femaDeclarationString: "DR-4957-FL", designatedArea: "Volusia County", ihProgramDeclared: true, iaProgramDeclared: false, lastIAFilingDate: "2027-01-25T00:00:00.000Z" },
  { femaDeclarationString: "DR-4957-FL", designatedArea: "Indian River County", ihProgramDeclared: false, iaProgramDeclared: false, lastIAFilingDate: "2027-01-25T00:00:00.000Z" },
];
const open = (r, today = new Date("2026-12-13")) => (r.ihProgramDeclared || r.iaProgramDeclared) && (!r.lastIAFilingDate || new Date(r.lastIAFilingDate) >= today);
for (const r of rows) console.log(r.designatedArea, open(r) ? "individual help OPEN" : "no individual help");
