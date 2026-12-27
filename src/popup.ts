import savedKeys from "./savedKeys";
import newHostFacade from "./host/hostFacade";
import newKeyValues from "./core/keyValues";
import newPopup from "./core/popup";
import popupView from "./ui/popupView";

document.addEventListener("DOMContentLoaded", () => {
  const popup = newPopup(savedKeys, newKeyValues(newHostFacade()), (state) => view.render(state));
  const view = popupView(popup);
  void popup.load();
});
