const menu = document.querySelector(".mobile-menu");
const sidebar = document.querySelector("#sidebar");

function closeNavigation() {
    sidebar?.classList.remove("is-open");
    menu?.setAttribute("aria-expanded", "false");
}

menu?.addEventListener("click", () => {
    const open = sidebar.classList.toggle("is-open");
    menu.setAttribute("aria-expanded", String(open));
    if (open) sidebar.querySelector(".nav-link")?.focus();
});
document.querySelector("[data-nav-close]")?.addEventListener("click", closeNavigation);
document.addEventListener("keydown", event => {
    if (event.key === "Escape" && sidebar?.classList.contains("is-open")) {
        closeNavigation();
        menu.focus();
    }
});

const movement = document.querySelector("[data-movement-kind]");
if (movement) {
    const fields = [...document.querySelectorAll("[data-movement-field]")];
    const warning = document.querySelector("[data-end-warning]");
    function showMovementFields() {
        fields.forEach(field => {
            const visible = field.dataset.movementField === movement.value;
            field.hidden = !visible;
            const input = field.querySelector("input,select");
            input.disabled = !visible;
            if (input.tagName === "SELECT") input.required = visible;
        });
        warning.hidden = movement.value === "Transfer";
    }
    movement.addEventListener("change", showMovementFields);
    showMovementFields();
}

document.querySelector("[data-category]")?.addEventListener("change", event => {
    const months = event.target.selectedOptions[0]?.dataset.months;
    if (months) document.querySelector("#UsefulMonths").value = months;
});

document.querySelectorAll("form[data-confirm]").forEach(form => {
    form.addEventListener("submit", event => {
        if (!window.confirm(form.dataset.confirm)) event.preventDefault();
    });
});
