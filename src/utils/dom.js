export function selectElement(selector) {
    return document.querySelector(selector);
}
export function selectAllElements(selector) {
    return document.querySelectorAll(selector);
}
export function getElementText(element) {
    return element.innerText.trim();
}
export function getElementValue(element) {
    return element.value.trim();
}
export function createElement(tag, className, textContent) {
    const element = document.createElement(tag);
    if (className) {
        element.className = className;
    }
    if (textContent) {
        element.textContent = textContent;
    }
    return element;
}
export function appendChild(parent, child) {
    parent.appendChild(child);
}
export function clearElement(element) {
    element.innerHTML = '';
}
