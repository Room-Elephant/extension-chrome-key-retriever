import entryStore from "./entryStore";
import newHostFacade from "./host/hostFacade";
import newEntryValues from "./core/entryValues";
import newSuggestions from "./core/suggestions";
import newPopup from "./core/popup";
import popupView from "./ui/popupView";

document.addEventListener("DOMContentLoaded", () => {
  const host = newHostFacade();
  const popup = newPopup(entryStore, newEntryValues(host), newSuggestions(host), (state) => view.render(state));
  const view = popupView(popup);
  void popup.load();
});
