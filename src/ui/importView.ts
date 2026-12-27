import { getElement } from "./dom";
import { ImportResult } from "../core/keyFile";

const ERRORS = {
  "not-a-key-file":
    "This isn't a file with entries from Key Retriever, or it has a mistake in it. No entries were added.",
  failed: "Your entries couldn't be saved. Please try again.",
};

/** The page to import keys. It isn't in the popup, because browsers can close that when the user chooses a file. */
function newImportView(importKeys: (text: string) => Promise<ImportResult>) {
  const fileInput = getElement<HTMLInputElement>("keyFile");
  const added = getElement("added");
  const skipped = getElement("skipped");
  const error = getElement("importError");

  // So the same file can be chosen again.
  fileInput.addEventListener("click", () => (fileInput.value = ""));
  fileInput.addEventListener("change", async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    showResult(await importKeys(await file.text()));
  });

  function showResult(result: ImportResult) {
    const failed = "error" in result;
    error.textContent = failed ? ERRORS[result.error] : "";
    added.textContent = failed ? "" : describeAdded(result.added);
    skipped.textContent =
      failed || !result.skipped.length
        ? ""
        : `Skipped, because you already have entries with these aliases: ${result.skipped.join(", ")}.`;
  }
}

function describeAdded(count: number) {
  if (!count) return "No entries were added.";
  return count === 1 ? "1 entry was added." : `${count} entries were added.`;
}

export default newImportView;
