import entryStore from "./entryStore";
import { importEntries } from "./core/entryFile";
import newImportView from "./ui/importView";

document.addEventListener("DOMContentLoaded", () => {
  newImportView((text) => importEntries(entryStore, text));
});
