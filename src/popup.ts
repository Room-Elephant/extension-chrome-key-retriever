import keyStore from "./browser/keyStore";
import newPageStorage from "./browser/pageStorage";
import keyService from "./core/keyService";
import newPopup from "./core/popup";
import popupView from "./ui/popupView";

document.addEventListener("DOMContentLoaded", () => {
  const popup = newPopup(keyStore, keyService(newPageStorage()), (state) => view.render(state));
  const view = popupView(popup);
  void popup.load();
});
