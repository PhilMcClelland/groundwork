// fixtures/rings: the popover case opens its popover so its child can be measured in the top layer
const pop = document.getElementById('pop');
document.getElementById('pop-btn').addEventListener('click', () => pop.togglePopover());
