export function selectElement(selector: string): HTMLElement | null {
    return document.querySelector(selector);
}

export function selectAllElements(selector: string): NodeListOf<HTMLElement> {
    return document.querySelectorAll(selector);
}

export function getElementText(element: HTMLElement): string {
    return element.innerText.trim();
}

export function getElementValue(element: HTMLInputElement | HTMLSelectElement): string {
    return element.value.trim();
}

export function createElement(tag: string, className?: string, textContent?: string): HTMLElement {
    const element = document.createElement(tag);
    if (className) {
        element.className = className;
    }
    if (textContent) {
        element.textContent = textContent;
    }
    return element;
}

export function appendChild(parent: HTMLElement, child: HTMLElement): void {
    parent.appendChild(child);
}

export function clearElement(element: HTMLElement): void {
    element.innerHTML = '';
}