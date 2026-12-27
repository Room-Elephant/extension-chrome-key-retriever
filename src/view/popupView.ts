import { getElement, setVisible } from "../common";
import { parseCookieDomain } from "../domain/keys/cookieDomain";
import { Popup, PopupState } from "../domain/popup/popup";
import { Type } from "../domain/types";
import newKeyRow, { KeyRow } from "./keyRow";

/** Shows the state of the popup and passes on what the user does. It keeps no state of its own. */
function popupView(popup: Popup) {
  const form = getElement<HTMLFormElement>("add-key-form");
  const keyList = getElement("keyList");
  const keyRows = new Map<number, KeyRow>();

  getElement("addKeyBtn").addEventListener("click", popup.openForm);
  getElement("refreshBtn").addEventListener("click", popup.refresh);
  getElement("saveKeyBtn").addEventListener("click", saveForm);
  getElement("cancelAddKeyBtn").addEventListener("click", () => {
    form.classList.remove("was-validated");
    popup.closeForm();
  });

  function render({ page, rows, unreadable }: PopupState) {
    setVisible(getElement("emptyPage"), page === "list" && !rows.length);
    setVisible(getElement("unreadable"), page === "list" && unreadable);
    setVisible(keyList, page === "list");
    setVisible(getElement("keyListFooter"), page === "list");
    setVisible(getElement("addKeyForm"), page === "form");
    setVisible(getElement("addKeyFooter"), page === "form");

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
    const field = (name: string) => new FormData(form).get(name) as string;
    const type = field("storage") as Type;
    const typedDomain = type === Type.COOKIE ? field("domain").trim() : "";
    const domain = parseCookieDomain(typedDomain);

    const wrongDomain = typedDomain && !domain;
    getElement<HTMLInputElement>("domain").setCustomValidity(wrongDomain ? "Not a domain" : "");
    form.classList.add("was-validated");
    if (!form.checkValidity()) return;

    const newItem = {
      type,
      key: field("key"),
      subKey: field("subKey") || undefined,
      domain,
      alias: field("alias"),
    };
    form.classList.remove("was-validated");
    form.reset();
    await popup.addKey(newItem);
  }

  return { render };
}

export default popupView;
