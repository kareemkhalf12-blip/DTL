// Adds an Arabic file-name hint next to every native file input.
// Call after rendering markup that contains <input type="file">.
export function labelFileInputs(root = document) {
  for (const input of root.querySelectorAll('input[type="file"]')) {
    if (input.dataset.labelled) continue;
    input.dataset.labelled = '1';
    const name = document.createElement('span');
    name.className = 'file-name';
    name.textContent = 'لم يتم اختيار ملف';
    input.insertAdjacentElement('afterend', name);
    input.addEventListener('change', () => {
      name.textContent = input.files?.[0]?.name ?? 'لم يتم اختيار ملف';
    });
  }
}
