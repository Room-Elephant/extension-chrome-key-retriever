import { getElement, setVisible } from "./dom";
import { parseCookieDomain } from "../core/cookieDomain";
import { Popup, PopupState } from "../core/popup";
import { NewKey, StorageType } from "../core/types";
import newKeyRow, { KeyRow } from "./keyRow";

/** Shows the state of the popup and passes on what the user does. It keeps no state of its own. */
function popupView(popup: Popup) {
  const form = getElement<HTMLFormElement>("add-key-form");
  const keyList = getElement("keyList");
  const keyRows = new Map<number, KeyRow>();

  getElement("addKeyBtn").addEventListener("click", popup.openForm);
  getElement("refreshBtn").addEventListener("click", popup.refresh);
  getElement("saveKeyBtn").addEventListener("click", saveForm);
  form.addEventListener("input", readForm);
  getElement("cancelAddKeyBtn").addEventListener("click", () => {
    form.classList.remove("was-validated");
    popup.closeForm();
  });

  function render({ screen, rows, unreadable }: PopupState) {
    setVisible(getElement("failed"), screen === "failed");
    setVisible(getElement("emptyPage"), screen === "list" && !rows.length);
    setVisible(getElement("unreadable"), screen === "list" && unreadable);
    setVisible(keyList, screen === "list");
    setVisible(getElement("keyListFooter"), screen === "list");
    setVisible(getElement("addKeyForm"), screen === "form");
    setVisible(getElement("addKeyFooter"), screen === "form");

    const ids = new Set(rows.map(({ item }) => item.id));
    for (const [id, { element }] of keyRows) {
      if (ids.has(id)) continue;
      element.remove();
      keyRows.delete(id);
    }

    for (const row of rows) {
      let keyRow = keyRows.get(row.item.id);
      if (!keyRow) {
        keyRow = newKeyRow(row, popup);
        keyRows.set(row.item.id, keyRow);
        keyList.append(keyRow.element);
      }
      keyRow.update(row);
    }
  }

  async function saveForm() {
    const newKey = readForm();
    form.classList.add("was-validated");
    if (!form.checkValidity()) return;

    form.classList.remove("was-validated");
    form.reset();
    await popup.addKey(newKey);
  }

  /** Also marks the fields that aren't right. */
  function readForm(): NewKey {
    const field = (name: string) => new FormData(form).get(name) as string;
    const type = field("storage") as StorageType;
    const alias = field("alias").trim();
    const typedDomain = type === StorageType.COOKIE ? field("domain").trim() : "";
    const domain = parseCookieDomain(typedDomain);

    getElement<HTMLInputElement>("domain").setCustomValidity(typedDomain && !domain ? "Not a domain" : "");

    let aliasError = "";
    if (!alias) aliasError = "Please choose an alias for your key.";
    else if (popup.isAliasTaken({ type, alias })) aliasError = "You already use this alias for this type of storage.";
    getElement<HTMLInputElement>("alias").setCustomValidity(aliasError);
    getElement("aliasFeedback").textContent = aliasError;

    return { type, key: field("key"), subKey: field("subKey") || undefined, domain, alias };
  }

  return { render };
}

export default popupView;
