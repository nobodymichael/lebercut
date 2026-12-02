/* Wymuszenie pełnego trybu na telefonie przez parametr ?mode=pro. */
if(new URLSearchParams(location.search).get('mode')==='pro')document.documentElement.classList.add('force-pro');
