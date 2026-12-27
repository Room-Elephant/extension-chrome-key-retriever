import browserFacade from "./adapters/browser/browserFacade";
import appStore from "./adapters/persistence/store";
import keyService from "./domain/keys/keyService";
import newPopup from "./domain/popup/popup";
import popupView from "./view/popupView";

document.addEventListener("DOMContentLoaded", () => {
  const popup = newPopup(appStore(), keyService(browserFacade()), (state) => view.render(state));
  const view = popupView(popup);
  void popup.load();
});
