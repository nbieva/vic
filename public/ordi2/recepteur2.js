// VARIABLES GLOBALES
let socket;
let motActuel = null;
let video;              // Flux vidéo de la caméra
let bodyPix;            // Modèle de segmentation ML5
let segmentation;       // Résultat de la segmentation
let imageRevelee;      // Image révélée par le corps
let imageMasque;        // Image qui masque le reste
let imagesReady = false; // Flag pour savoir si les images sont prêtes
let debugMode = true;   // Afficher des infos de debug
let motATrouver;        // Le mot à deviner (vient de l'ordi 1 via websocket)







// PRÉCHARGEMENT DES IMAGES
function preload() {
  imageRevelee = loadImage('test.jpg');
  imageMasque = loadImage('test.jpg');
}

// CONFIGURATION INITIALE
function setup() {
  let canvas = createCanvas(windowWidth, windowHeight);
  pixelDensity(1);
    socket = io();
  
  // Initialiser la caméra
  video = createCapture(VIDEO, videoReady);
  video.size(640, 480);
  video.hide();
  
  select('#status').html('Initialisation de la caméra...');

  // Quand on reçoit un message du serveur
  socket.on('messageFromServer', (msg) => {
    console.log('Message reçu :', msg);
    if (msg.mot) {
      motActuel = msg.mot;
      imagesReady = false;
      
      // Ajouter un timestamp pour éviter le cache du navigateur
      let timestamp = Date.now();
      let imgALoaded = false;
      let imgBLoaded = false;
      
      loadImage(`${msg.mot}-a.jpg?t=${timestamp}`, (img) => {
        imageRevelee = img;
        imgALoaded = true;
        console.log('✓ Image révélée chargée:', msg.mot);
        if (imgALoaded && imgBLoaded) imagesReady = true;
      }, (err) => {
        console.error('✗ Erreur chargement image-a:', msg.mot, err);
      });
      
      loadImage(`${msg.mot}-b.jpg?t=${timestamp}`, (img) => {
        imageMasque = img;
        imgBLoaded = true;
        console.log('✓ Image masque chargée:', msg.mot);
        if (imgALoaded && imgBLoaded) imagesReady = true;
      }, (err) => {
        console.error('✗ Erreur chargement image-b:', msg.mot, err);
      });
    } 
  });
}


// Callback quand la vidéo est prête
function videoReady() {
  console.log('✓ Caméra prête');
  // Charger BodyPix APRÈS que la vidéo soit prête
  let options = {
    maskType: 'person',
    flipped: true  // Important pour le miroir
  };
  bodyPix = ml5.bodySegmentation('BodyPix', options, modelLoaded);
}

// CALLBACK QUAND LE MODÈLE EST CHARGÉ
function modelLoaded() {
  console.log('✓ BodyPix chargé !');
  // Lancer la détection en continu
  bodyPix.detectStart(video, gotResults);
}

// CALLBACK AVEC LES RÉSULTATS
function gotResults(result) {
  segmentation = result;
  if (debugMode && frameCount % 60 === 0) {
    console.log('Segmentation reçue:', result);
  }
}

// BOUCLE DE DESSIN PRINCIPALE
function draw() {
  background(255,0,0);
  
  // Vérifier si on a une segmentation valide
  if (!segmentation) {
    fill(255);
    textSize(20);
    text('Attente de la segmentation...', 20, 50);
    return;
  }
  
  // Vérifier si le masque existe
  if (!segmentation.mask) {
    console.log('Segmentation sans masque:', segmentation);
    return;
  }
  
  // Vérifier si les images sont prêtes
  if (!imagesReady || !imageRevelee || !imageMasque) {
    fill(255);
    textSize(20);
    text('Attente des images... Mot: ' + (motActuel || 'aucun'), 20, 50);
    return;
  }
  
  // On a un masque valide !
  let maskImg = segmentation.mask;
  
  // Dessiner l'image masque (fond) en premier

  image(imageMasque, 0, 0, width, height);
  // Utiliser le masque comme "découpe" pour révéler l'image
  // Le masque de BodyPix est blanc là où il y a une personne
  
  // Méthode avec blend mode
  // Dessiner l'image à révéler
  image(imageRevelee, 0, 0, width, height);
  
  // Utiliser le masque inversé pour cacher ce qui n'est pas le corps
  blendMode(BLEND);
  image(maskImg, 0, 0, width, height);
  blendMode(BLEND);
  
  // Afficher infos de debug
  fill(255);
  noStroke();
  textSize(14);
  textAlign(LEFT);
  text('FPS: ' + floor(frameRate()), 10, 20);
  
  if (debugMode) {
    text('Masque: ' + maskImg.width + 'x' + maskImg.height, 10, 40);
  }
}

// Touche 'D' pour activer/désactiver le debug
function keyPressed() {
  if (key === 'd' || key === 'D') {
    debugMode = !debugMode;
    console.log('Debug mode:', debugMode);
  }
}
