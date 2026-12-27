import { getElement } from "./dom";
import { ImportResult } from "../core/keyFile";

const ERRORS = {
  "not-a-key-file": "This isn't a file with keys from Key Retriever, or it has a mistake in it. No keys were added.",
  failed: "Your keys couldn't be saved. Please try again.",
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
        : `Skipped, because you already have keys with these aliases: ${result.skipped.join(", ")}.`;
  }
}

function describeAdded(count: number) {
  if (!count) return "No keys were added.";
  return count === 1 ? "1 key was added." : `${count} keys were added.`;
}

export default newImportView;
