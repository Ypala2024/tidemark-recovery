// Extracts the ```change block an agent proposes.
export function parseChange(text) {
  const m = text.match(/```change\s*([\s\S]*?)```/);
  if (!m) return null;
  const c = JSON.parse(m[1]);
  if (!c.summary || !Array.isArray(c.files) || !c.files.length || c.files.length > 5) throw new Error("bad change block");
  return c;
}
const reply = 'Sure, here it is.\n```change\n{"summary":"Bigger title","files":[{"path":"public/index.html","content":"<h1>Hi</h1>"}]}\n```';
console.log(parseChange(reply));
