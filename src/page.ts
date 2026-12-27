import { getElement } from "./common";
import { NewStoredItem, StoredItem, Type, ValueItem } from "./domain/types";
import { Action } from "./types/action";
import { Page } from "./types/page";
import { newSessionItem, newLocalItem, newCookieItem } from "./view/items";

const DEFAULT_PAGE = {
  emptyPage: false,
  addKeyForm: false,
  addKeyFooter: false,
  keyListElement: false,
  keyListFooterElement: false,
  listActions: false,
};

interface PageActions {
  storeSave: (item: NewStoredItem) => void;
  storeDelete: (id: number) => void;
  storeSet: (item: StoredItem, value: string) => Promise<void>;
  refreshValues: (items: StoredItem[]) => void;
}

function appPage({ storeSave, storeDelete, storeSet, refreshValues }: PageActions) {
  const PAGES = {
    EMPTY: {
      ...DEFAULT_PAGE,
      emptyPage: true,
      keyListFooterElement: true,
    },
    LIST: {
      ...DEFAULT_PAGE,
      keyListElement: true,
      keyListFooterElement: true,
      listActions: true,
    },
    ADD: {
      ...DEFAULT_PAGE,
      addKeyForm: true,
      addKeyFooter: true,
    },
  };
  let presentationItems: StoredItem[] = [];
  let valueItems: ValueItem[] = [];

  getElement("addKeyBtn").addEventListener("click", () => show(PAGES.ADD));

  getElement("refreshBtn").addEventListener("click", () => refreshValues(presentationItems));

  getElement("saveKeyBtn").addEventListener("click", () => {
    if (formValidation()) onSaveItem();
  });

  getElement("cancelAddKeyBtn").addEventListener("click", () => {
    removeFormValidation();
    if (!presentationItems.length) {
      show(PAGES.EMPTY);
      return;
    }
    show(PAGES.LIST);
  });

  function show(page: Page) {
    const emptyPage = document.getElementById("emptyPage");
    const addKeyForm = document.getElementById("addKeyForm");
    const addKeyFooter = document.getElementById("addKeyFooter");
    const keyListElement = document.getElementById("keyList");
    const keyListFooterElement = document.getElementById("keyListFooter");
    const listActions = document.getElementsByClassName("listActions");
    const viewButtons = document.getElementsByClassName("viewBtn");
    const viewCards = document.getElementsByClassName("tokenTextArea");

    if (page.emptyPage) emptyPage?.classList.remove("display-none");
    else emptyPage?.classList.add("display-none");

    if (page.addKeyForm) addKeyForm?.classList.remove("display-none");
    else addKeyForm?.classList.add("display-none");

    if (page.addKeyFooter) addKeyFooter?.classList.remove("display-none");
    else addKeyFooter?.classList.add("display-none");

    if (page.keyListElement) keyListElement?.classList.remove("display-none");
    else keyListElement?.classList.add("display-none");

    if (page.keyListFooterElement) keyListFooterElement?.classList.remove("display-none");
    else keyListFooterElement?.classList.add("display-none");

    if (page.listActions) [...listActions].forEach((action) => action.classList.remove("invisible"));
    else [...listActions].forEach((action) => action.classList.add("invisible"));

    [...viewButtons].forEach((btn) => {
      const lastChild = btn.lastElementChild as HTMLElement;
      if (lastChild?.classList.contains("fa-eye-slash")) {
        lastChild.classList.remove("fa-eye-slash");
        lastChild.classList.add("fa-eye");
      }
    });

    [...viewCards].forEach((card) => card.classList.add("display-none"));
  }

  function renderPresentationList(items: StoredItem[]) {
    presentationItems = items;

    const keyListElement = getElement("keyList");
    keyListElement.textContent = "";

    const actions: Action = {
      setFnc: onSetItemValue,
      copyFnc: onCopyValue,
      viewFnc: onViewValue,
      deleteFnc: onDeleteItem,
    };

    presentationItems.forEach((presentationItem) => {
      let item: HTMLLIElement;
      switch (presentationItem.type) {
        case Type.SESSION:
          item = newSessionItem(presentationItem, actions);
          break;
        case Type.LOCAL:
          item = newLocalItem(presentationItem, actions);
          break;
        case Type.COOKIE:
          item = newCookieItem(presentationItem, actions);
      }
      keyListElement.appendChild(item);
    });
  }

  function renderValueElements({ itemValues, newValue }: { itemValues?: ValueItem[]; newValue?: ValueItem }) {
    valueItems = itemValues || valueItems;
    if (newValue) {
      const updatableItem = valueItems.find(({ id }) => id === newValue.id);
      if (updatableItem) updatableItem.value = newValue.value;
    }

    presentationItems.forEach(({ id }) => renderValue(id, valueItems.find((item) => item.id === id)?.value));
  }

  function renderValue(id: number, value: string | undefined) {
    const copyBtn = getElement(`copyBtn-${id}`);
    const textArea = getElement<HTMLTextAreaElement>(`token-${id}`);
    const viewBtn = getElement<HTMLButtonElement>(`viewBtn-${id}`);

    if (value !== undefined) {
      copyBtn.classList.remove("display-none");
      textArea.defaultValue = value;
      // Once the user has typed in the text area, it only shows changes made through `value`.
      textArea.value = value;
      viewBtn.disabled = false;
      return;
    }

    if (copyBtn.classList.contains("display-none")) return;

    copyBtn.classList.add("display-none");
    textArea.defaultValue = "";
    textArea.value = "";
    viewBtn.disabled = true;
  }

  function onSaveItem() {
    const formData = getFormData();
    clearFormData();
    removeFormValidation();
    storeSave(formData);
  }

  function onDeleteItem(itemId: number) {
    storeDelete(itemId);
  }

  async function onSetItemValue(itemId: number, value: string) {
    const item = presentationItems.find(({ id }) => id === itemId);
    if (!item) return;

    await storeSet(item, value);

    onViewValue(itemId, getElement(`viewBtn-${itemId}`));
  }

  function onCopyValue(element: HTMLButtonElement, itemId: number) {
    const token = getElement(`token-${itemId}`).textContent;
    navigator.clipboard.writeText(token).then(
      function () {
        const icon = element.lastChild as HTMLElement;
        if (icon instanceof Element) {
          icon.classList.remove("fa-copy");
          icon.classList.add("fa-check");
          icon.style.color = "var(--green)";
          setTimeout(function () {
            icon.classList.remove("fa-check");
            icon.classList.add("fa-copy");
            icon.style.color = "var(--dark-gray)";
          }, 1000);
        }
      },
      function (err) {
        console.log("🐶 ~ could not copy text due to:", err);
      },
    );
  }

  function onViewValue(id: number, element: HTMLButtonElement | HTMLElement) {
    const textArea = document.getElementById(`token-${id}`) as HTMLInputElement;
    textArea.disabled = true;
    const keyDetails = document.getElementById(`key-${id}`);

    const icon = element.firstElementChild as HTMLElement;
    const text = element.lastChild as Text;

    if (icon.classList.contains("fa-eye")) {
      textArea.classList.remove("display-none");
      keyDetails?.classList.remove("display-none");
      icon.classList.remove("fa-eye");
      icon.classList.add("fa-eye-slash");
      text.nodeValue = "Hide value";
    } else {
      textArea.classList.add("display-none");
      keyDetails?.classList.add("display-none");
      icon.classList.remove("fa-eye-slash");
      icon.classList.add("fa-eye");
      text.nodeValue = "View value";
    }
  }

  function getFormData(): NewStoredItem {
    const alias: string = (document.getElementById("alias") as HTMLInputElement).value;
    const key: string = (document.getElementById("key") as HTMLInputElement).value;
    const subKey: string | undefined = (document.getElementById("subKey") as HTMLInputElement).value || undefined;
    const type = (document.querySelector('input[name="storage"]:checked') as HTMLInputElement).value as Type;

    return { alias, key, subKey, type };
  }

  function clearFormData() {
    (document.getElementById("alias") as HTMLInputElement).value = "";
    (document.getElementById("key") as HTMLInputElement).value = "";
    (document.getElementById("subKey") as HTMLInputElement).value = "";
    (document.querySelector('input[name="storage"]') as HTMLInputElement).checked = false;
    (document.querySelector('input[id="sessionStorage"]') as HTMLInputElement).checked = true;
  }

  function formValidation() {
    const form = document.getElementById("add-key-form") as HTMLFormElement;
    const validForm = form.checkValidity();
    form.classList.add("was-validated");
    return validForm;
  }

  function removeFormValidation() {
    const form = getElement("add-key-form");
    form.classList.remove("was-validated");
  }

  return {
    show,
    renderPresentationList,
    renderValueElements,
    PAGES,
  };
}

export default appPage;
export type AppPage = ReturnType<typeof appPage>;
