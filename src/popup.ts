import entryStore from "./entryStore";
import newHostFacade from "./host/hostFacade";
import newEntryValues from "./core/entryValues";
import newPopup from "./core/popup";
import popupView from "./ui/popupView";

document.addEventListener("DOMContentLoaded", () => {
  const popup = newPopup(entryStore, newEntryValues(newHostFacade()), (state) => view.render(state));
  const view = popupView(popup);
  void popup.load();
});
