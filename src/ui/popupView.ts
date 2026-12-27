import { downloadFile, getElement, setVisible } from "./dom";
import { Popup, PopupState } from "../core/popup";
import newFormView from "./formView";
import newEntryRow, { EntryRow } from "./entryRow";

function popupView(popup: Popup) {
  const formView = newFormView(popup);
  const entryList = getElement("entryList");
  const entryRows = new Map<number, EntryRow>();

  getElement("addEntryBtn").addEventListener("click", () => popup.openForm());
  getElement("refreshBtn").addEventListener("click", popup.refresh);
  const exportButton = getElement<HTMLButtonElement>("exportBtn");
  exportButton.addEventListener("click", () => downloadFile("key-retriever-keys.json", popup.exportEntries()));

  function render({ screen, form, rows, unreadable }: PopupState) {
    const showList = screen === "list" && !form;
    setVisible(getElement("failed"), screen === "failed");
    setVisible(getElement("emptyPage"), showList && !rows.length);
    setVisible(getElement("unreadable"), showList && unreadable);
    setVisible(entryList, showList);
    setVisible(getElement("entryListFooter"), showList);
    exportButton.disabled = !rows.length;
    formView.render(form);

    const ids = new Set(rows.map(({ entry }) => entry.id));
    for (const [id, { element }] of entryRows) {
      if (ids.has(id)) continue;
      element.remove();
      entryRows.delete(id);
    }

    for (const row of rows) {
      let entryRow = entryRows.get(row.entry.id);
      if (!entryRow) {
        entryRow = newEntryRow(row.entry.id, popup);
        entryRows.set(row.entry.id, entryRow);
        entryList.append(entryRow.element);
      }
      entryRow.update(row);
    }
  }

  return { render };
}

export default popupView;
