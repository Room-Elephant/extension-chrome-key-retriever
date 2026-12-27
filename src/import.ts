import savedKeys from "./savedKeys";
import { importKeys } from "./core/keyFile";
import newImportView from "./ui/importView";

document.addEventListener("DOMContentLoaded", () => {
  newImportView((text) => importKeys(savedKeys, text));
});
