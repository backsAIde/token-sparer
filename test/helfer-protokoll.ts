// Helper process for the lock test: saves N Vorgänge with a given prefix as fast as possible.
const hebel = await import("../src/hebel.ts");
const [praefix, anzahl] = [process.argv[2], Number(process.argv[3])];
for (let i = 0; i < anzahl; i++) {
  hebel.vorgangSpeichern({ id: praefix + "-" + i, datum: "x", ordner: "x", sicherung: "x", pruefsummenVorher: {}, aenderungen: [] });
}
