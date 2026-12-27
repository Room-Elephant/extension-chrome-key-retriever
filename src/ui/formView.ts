import { getElement, setVisible } from "./dom";
import newSuggestionInput from "./suggestionInput";
import { EntryFields } from "../core/entryForm";
import { Form, Popup } from "../core/popup";
import { HostKey, StorageType } from "../core/types";

const ALIAS_ERRORS = {
  missing: "Please choose an alias for your entry.",
  taken: "You already use this alias for this type of storage.",
};

function newFormView(popup: Popup) {
  const element = getElement<HTMLFormElement>("entry-form");
  const keyInput = newSuggestionInput<HostKey>({
    id: "key",
    listTitle: "Keys on this page",
    getLabel: ({ key, domain }) => ({ name: key, detail: domain }),
    onChoose: popup.chooseKey,
  });
  const subKeyInput = newSuggestionInput<string>({
    id: "subKey",
    listTitle: "Sub-keys of this key",
    getLabel: (name) => ({ name }),
    onChoose: popup.chooseSubKey,
  });
  const inputs = {
    key: keyInput.input,
    subKey: subKeyInput.input,
    domain: getElement<HTMLInputElement>("domain"),
    alias: getElement<HTMLInputElement>("alias"),
  };
  const typeInputs = element.querySelectorAll<HTMLInputElement>("input[name=storage]");

  element.addEventListener("input", () => popup.changeForm(readFields()));
  getElement("saveEntryBtn").addEventListener("click", popup.saveForm);
  getElement("cancelFormBtn").addEventListener("click", popup.closeForm);

  function render(form?: Form) {
    setVisible(getElement("entryForm"), !!form);
    setVisible(getElement("entryFormFooter"), !!form);
    if (!form) {
      keyInput.close();
      subKeyInput.close();
      return;
    }

    const { fields, keySuggestions, subKeySuggestions, errors, saveFailed } = form;
    for (const input of typeInputs) input.checked = input.value === fields.type;
    keyInput.render(fields.key, keySuggestions);
    subKeyInput.render(fields.subKey, subKeySuggestions);
    inputs.domain.value = fields.domain;
    inputs.alias.value = fields.alias;

    element.classList.toggle("was-validated", !!errors);
    inputs.key.setCustomValidity(errors?.key ?? "");
    inputs.domain.setCustomValidity(errors?.domain ?? "");
    inputs.alias.setCustomValidity(errors?.alias ?? "");
    getElement("aliasFeedback").textContent = errors?.alias ? ALIAS_ERRORS[errors.alias] : "";
    getElement("saveFailed").textContent = saveFailed ? "Couldn't save your entry. Please try again." : "";
  }

  function readFields(): EntryFields {
    const type = [...typeInputs].find((input) => input.checked)?.value as StorageType;
    return {
      type,
      key: inputs.key.value,
      subKey: inputs.subKey.value,
      domain: inputs.domain.value,
      alias: inputs.alias.value,
    };
  }

  return { render };
}

export default newFormView;
