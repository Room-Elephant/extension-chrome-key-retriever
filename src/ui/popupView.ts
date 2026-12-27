import { downloadFile, getElement, setVisible } from "./dom";
import { Popup, PopupState } from "../core/popup";
import newFormView from "./formView";
import newKeyRow, { KeyRow } from "./keyRow";

/** Shows the state of the popup and passes on what the user does. It keeps no state of its own. */
function popupView(popup: Popup) {
  const formView = newFormView(popup);
  const keyList = getElement("keyList");
  const keyRows = new Map<number, KeyRow>();

  getElement("addKeyBtn").addEventListener("click", () => popup.openForm());
  getElement("refreshBtn").addEventListener("click", popup.refresh);
  const exportButton = getElement<HTMLButtonElement>("exportBtn");
  exportButton.addEventListener("click", () => downloadFile("key-retriever-keys.json", popup.exportKeys()));

  function render({ screen, form, rows, unreadable }: PopupState) {
    const showList = screen === "list" && !form;
    setVisible(getElement("failed"), screen === "failed");
    setVisible(getElement("emptyPage"), showList && !rows.length);
    setVisible(getElement("unreadable"), showList && unreadable);
    setVisible(keyList, showList);
    setVisible(getElement("keyListFooter"), showList);
    exportButton.disabled = !rows.length;
    formView.render(form);

    const ids = new Set(rows.map(({ item }) => item.id));
    for (const [id, { element }] of keyRows) {
      if (ids.has(id)) continue;
      element.remove();
      keyRows.delete(id);
    }

    for (const row of rows) {
      let keyRow = keyRows.get(row.item.id);
      if (!keyRow) {
        keyRow = newKeyRow(row.item.id, popup);
        keyRows.set(row.item.id, keyRow);
        keyList.append(keyRow.element);
      }
      keyRow.update(row);
    }
  }

  return { render };
}

export default popupView;
