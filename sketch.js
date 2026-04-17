let gridSize;
let playerPos;
let visitedRooms = [];
let gameState = "START"; // START, PLAY, GAMEOVER, WIN
let roomCount = 0;
let secondChanceAvailable = true;
let cooldownCount = 0;
let message = "探索開始！點擊門來移動。";
let lastMoveIllegal = false;
let blockedBoundaryDoors = []; // 紀錄當前房間中已嘗試過的邊界座標
let gameOverReason = ""; // 紀錄遊戲結束的原因

let drawingLayer;
let gameAreaWidth;
let brushColor;
let isEraser = false;
let paletteColors = [];
let selectedColorIndex = 0;

function setup() {
  createCanvas(windowWidth, windowHeight);
  gameAreaWidth = windowWidth * 0.8; // 80% 遊戲區, 20% 畫板
  drawingLayer = createGraphics(windowWidth - gameAreaWidth, windowHeight);
  drawingLayer.background(40); // 畫板背景改為深灰色

  // 初始化顏色
  paletteColors = [
    color(100, 200, 255), // 預設藍
    color(100, 255, 100), // 綠
    color(255, 100, 100), // 紅
    color(255, 255, 255)  // 白
  ];
  brushColor = paletteColors[0];
}

function resetGame(selectedSize) {
  gridSize = selectedSize || floor(random(5, 14));
  playerPos = {
    x: floor(random(gridSize)),
    y: floor(random(gridSize))
  };
  visitedRooms = [];
  visitedRooms.push({ x: playerPos.x, y: playerPos.y });
  roomCount = 1;
  secondChanceAvailable = true;
  cooldownCount = 0;
  gameState = "PLAY";
  gameOverReason = "";
  blockedBoundaryDoors = [];
  message = `地圖大小: ${gridSize}x${gridSize}。找到出口吧（或盡力生存）！`;
  lastMoveIllegal = false;
  // 重置畫板內容
  drawingLayer.background(40);
}

function windowResized() {
  let oldDrawing = drawingLayer;
  resizeCanvas(windowWidth, windowHeight);
  gameAreaWidth = windowWidth * 0.8;
  
  // 重新建立畫板並縮放原有內容
  let newW = windowWidth - gameAreaWidth;
  let newH = windowHeight;
  let newDrawingLayer = createGraphics(newW, newH);
  newDrawingLayer.background(40);
  newDrawingLayer.image(oldDrawing, 0, 0, newW, newH); 
  drawingLayer = newDrawingLayer;
}

function draw() {
  background(10, 10, 18); // 更深的背景

  if (gameState === "START") {
    drawStartScreen();
    return;
  }

  if (gameState === "GAMEOVER") {
    drawGameOver();
    return;
  }

  if (gameState === "WIN") {
    drawWin();
    return;
  }

  drawRoom();
  drawMiniMap();
  drawUI();
  
  // 繪製畫板區域
  image(drawingLayer, gameAreaWidth, 0);

  // 繪製 20x20 網格參考線 (作為透明層覆蓋在畫板上)
  drawDrawingGrid();
  
  // 畫板邊界線與標題
  stroke(60, 100, 255);
  strokeWeight(2);
  line(gameAreaWidth, 0, gameAreaWidth, height);
  fill(150);
  noStroke();
  textSize(14);
  textAlign(CENTER);
  text("--- 記事畫板 ---", gameAreaWidth + (width - gameAreaWidth) / 2, 20);
  
  drawPalette();
}

function drawStartScreen() {
  push();
  textAlign(CENTER, CENTER);
  
  // 標題發光效果
  drawingContext.shadowBlur = 20;
  drawingContext.shadowColor = 'blue';
  fill(100, 200, 255);
  textSize(min(width * 0.08, 60));
  textStyle(BOLD);
  text("迷 蹤 探 索", width / 2, height * 0.2);
  
  drawingContext.shadowBlur = 0;
  fill(200);
  textSize(min(width * 0.03, 20));
  text("選擇探索區域大小", width / 2, height * 0.32);

  // 難度按鈕
  let sizes = [5, 7, 9, 11, 13];
  let startY = height * 0.45;
  let spacing = min(height * 0.1, 75); 

  for (let i = 0; i < sizes.length; i++) {
    let bx = width / 2;
    let by = startY + i * spacing;
    let bw = min(gameAreaWidth * 0.4, 220); 
    let bh = min(height * 0.07, 50);

    // 檢查滑鼠懸停
    let isHovered = mouseX > bx - bw/2 && mouseX < bx + bw/2 && mouseY > by - bh/2 && mouseY < by + bh/2;
    
    push();
    rectMode(CENTER);
    translate(bx, by);
    if (isHovered) scale(1.05); // 懸停縮放動畫

    if (isHovered) {
      drawingContext.shadowBlur = 25;
      drawingContext.shadowColor = '#4facfe';
      let grad = drawingContext.createLinearGradient(-bw/2, 0, bw/2, 0);
      grad.addColorStop(0, '#4facfe');
      grad.addColorStop(1, '#00f2fe');
      drawingContext.fillStyle = grad;
      stroke(255);
      strokeWeight(2);
    } else {
      fill(25, 25, 45);
      stroke(79, 172, 254, 150);
      strokeWeight(1);
    }
    rect(0, 0, bw, bh, 15);
    
    noStroke();
    fill(isHovered ? 255 : 200);
    textSize(bh * 0.45);
    textStyle(BOLD);
    text(`探索區域 ${sizes[i]}x${sizes[i]}`, 0, 0);
    pop();
  }
  pop();
}

function drawGameOver() {
  background(10, 5, 5, 200);
  push();
  textAlign(CENTER, CENTER);
  drawingContext.shadowBlur = 30;
  drawingContext.shadowColor = 'red';
  fill(255, 50, 50);
  textSize(min(width * 0.08, 70));
  let displayReason = gameOverReason === "TRAPPED" ? "被 困 之 處" : "深 淵 墜 落";
  if (gameOverReason === "SURRENDER") displayReason = "放 棄 探 索";
  text(displayReason, width / 2, height / 2 - 80);
  
  drawingContext.shadowBlur = 0;
  fill(255);
  textSize(24);
  text(`探索進度: ${roomCount} / ${gridSize * gridSize} 房間`, width / 2, height / 2 - 10);
  
  // 回到選單按鈕視覺
  let bw = 240, bh = 60, bx = width / 2, by = height / 2 + 100;
  let isHovered = mouseX > bx - bw/2 && mouseX < bx + bw/2 && mouseY > by - bh/2 && mouseY < by + bh/2;
  
  push();
  rectMode(CENTER);
  translate(bx, by);
  if (isHovered) scale(1.05);
  
  if (isHovered) {
    drawingContext.shadowBlur = 20;
    drawingContext.shadowColor = 'red';
    fill(100, 40, 40);
    stroke(255);
  } else {
    fill(60, 20, 20);
    stroke(200, 0, 0);
  }
  rect(0, 0, bw, bh, 15);
  fill(255);
  noStroke();
  text("放棄並返回主頁", 0, 0);
  pop();
}

function drawWin() {
  background(5, 15, 5, 200);
  push();
  textAlign(CENTER, CENTER);
  drawingContext.shadowBlur = 30;
  drawingContext.shadowColor = 'green';
  fill(100, 255, 100);
  textSize(min(width * 0.08, 70));
  text("傳 說 終 焉", width / 2, height / 2 - 80);
  
  drawingContext.shadowBlur = 0;
  fill(255);
  textSize(24);
  text(`你成功繪製了整張 ${gridSize}x${gridSize} 的地圖！`, width / 2, height / 2 - 10);

  // 回到選單按鈕視覺
  let bw = 240, bh = 60, bx = width / 2, by = height / 2 + 100;
  let isHovered = mouseX > bx - bw/2 && mouseX < bx + bw/2 && mouseY > by - bh/2 && mouseY < by + bh/2;
  
  push();
  rectMode(CENTER);
  translate(bx, by);
  if (isHovered) scale(1.05);

  if (isHovered) {
    drawingContext.shadowBlur = 20;
    drawingContext.shadowColor = 'lime';
    fill(40, 100, 40);
    stroke(255);
  } else {
    fill(20, 60, 20);
    stroke(0, 200, 0);
  }
  rect(0, 0, bw, bh, 15);
  fill(255);
  noStroke();
  text("凱旋而歸", 0, 0);
  pop();
}

function drawPalette() {
  let startX = gameAreaWidth + 25;
  let startY = 45;
  let btnSize = 32;

  // 1. 顏色選擇按鈕
  for (let i = 0; i < paletteColors.length; i++) {
    let bx = startX + i * (btnSize + 10);
    let by = startY;
    let isHover = mouseX > bx && mouseX < bx + btnSize && mouseY > by && mouseY < by + btnSize;
    
    push();
    if (!isEraser && selectedColorIndex === i) {
      stroke(255);
      strokeWeight(3);
    } else if (isHover) {
      stroke(200);
      strokeWeight(2);
    } else {
      noStroke();
    }
    fill(paletteColors[i]);
    rect(bx, by, btnSize, btnSize, 6);
    pop();
  }

  // 2. 橡皮擦按鈕
  let ex = startX;
  let ey = startY + btnSize + 15;
  let ew = 120, eh = 35;
  let isEraserHover = mouseX > ex && mouseX < ex + ew && mouseY > ey && mouseY < ey + eh;

  push();
  if (isEraser) {
    fill(100, 100, 150);
    stroke(255);
    strokeWeight(2);
  } else if (isEraserHover) {
    fill(80, 80, 110);
    noStroke();
  } else {
    fill(60, 60, 80);
    noStroke();
  }
  rect(ex, ey, ew, eh, 8);
  fill(255);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(14);
  textStyle(BOLD);
  text("橡皮擦", ex + ew/2, ey + eh/2);
  pop();
}

function drawDrawingGrid() {
  push();
  let dw = width - gameAreaWidth; // 畫板寬度
  let cellSize = dw / 20;         // 20x20 格子大小
  let startY = 120;               // 在工具列下方開始
  
  stroke(80, 80, 100, 100);       // 半透明的深藍色細線
  strokeWeight(1);

  // 繪製 20x20 網格
  for (let i = 0; i <= 20; i++) {
    // 垂直線
    let x = gameAreaWidth + i * cellSize;
    line(x, startY, x, startY + dw);
    
    // 水平線
    let y = startY + i * cellSize;
    line(gameAreaWidth, y, width, y);
  }
  pop();
}

function drawRoom() {
  let cx = gameAreaWidth / 2;
  let cy = height / 2;
  let roomSize = min(gameAreaWidth, height) * 0.7;

  // 1. 畫房間牆壁影子 (外框)
  rectMode(CENTER);
  noStroke();
  fill(10, 10, 20);
  rect(cx, cy, roomSize + 20, roomSize + 20, 10);

  // 2. 畫房間地板
  rectMode(CENTER);
  fill(45, 45, 60);
  stroke(80, 80, 100);
  strokeWeight(2);
  rect(cx, cy, roomSize, roomSize, 5);

  // 3. 畫地板網格線 (增加細節)
  stroke(60, 60, 80, 100);
  for(let i = -2; i <= 2; i++) {
    line(cx + i * (roomSize/5), cy - roomSize/2, cx + i * (roomSize/5), cy + roomSize/2);
    line(cx - roomSize/2, cy + i * (roomSize/5), cx + roomSize/2, cy + i * (roomSize/5));
  }

  // 畫四扇門 (改為方向標記，不寫文字)
  drawDoor(cx, cy - roomSize / 2, roomSize * 0.2, roomSize * 0.1, "UP");
  drawDoor(cx + roomSize / 2, cy, roomSize * 0.1, roomSize * 0.2, "RIGHT");
  drawDoor(cx, cy + roomSize / 2, roomSize * 0.2, roomSize * 0.1, "DOWN");
  drawDoor(cx - roomSize / 2, cy, roomSize * 0.1, roomSize * 0.2, "LEFT");
}

function drawDoor(x, y, w, h, dir) {
  push();
  rectMode(CENTER);
  stroke(20, 15, 10);
  strokeWeight(3);
  
  // 門體漸層
  let g = drawingContext.createLinearGradient(x-w/2, y-h/2, x+w/2, y+h/2);
  g.addColorStop(0, '#5d4037');
  g.addColorStop(1, '#2b1a13');
  drawingContext.fillStyle = g;
  rect(x, y, w, h, 5);

  // 方向小圖示 (取代文字)
  fill(255, 215, 0, 150);
  noStroke();
  translate(x, y);
  let iconSize = min(w, h) * 0.4;
  if (dir === "UP") triangle(-iconSize, iconSize/2, iconSize, iconSize/2, 0, -iconSize/2);
  if (dir === "DOWN") triangle(-iconSize, -iconSize/2, iconSize, -iconSize/2, 0, iconSize/2);
  if (dir === "LEFT") triangle(iconSize/2, -iconSize, iconSize/2, iconSize, -iconSize/2, 0);
  if (dir === "RIGHT") triangle(-iconSize/2, -iconSize, -iconSize/2, iconSize, iconSize/2, 0);
  pop();
}

function drawMiniMap() {
  let indicatorSize = 50; 
  let cX = 60; // 固定位置在左上角，作為導航指示器
  let cY = 60;

  // 導航儀背景
  fill(0, 0, 0, 150);
  stroke(80, 100, 255, 150);
  strokeWeight(2);
  ellipse(cX, cY, indicatorSize * 1.5);

  // 十字線
  stroke(80, 100, 255, 50);
  line(cX - 30, cY, cX + 30, cY);
  line(cX, cY - 30, cX, cY + 30);

  // 1. 當前位置 (紅色光點)
  fill(255, 0, 0);
  fill(255, 50, 50);
  noStroke();
  ellipse(cX, cY, indicatorSize * 0.3);
  // 發光效果
  fill(255, 0, 0, 50);
  ellipse(cX, cY, indicatorSize * 0.5);

  // 2. 畫來自的方向箭頭 (藍色)
  if (visitedRooms.length > 1) {
    let prevRoom = visitedRooms[visitedRooms.length - 2];
    let dx = playerPos.x - prevRoom.x;
    let dy = playerPos.y - prevRoom.y;

    push();
    translate(cX, cY);
    // 根據移動方向旋轉座標系
    if (dx === 1) rotate(0);           // 向右走，箭頭在左指向右
    else if (dx === -1) rotate(PI);    // 向左走，箭頭在右指向左
    else if (dy === 1) rotate(HALF_PI); // 向下走，箭頭在上指向下
    else if (dy === -1) rotate(-HALF_PI); // 向上走，箭頭在下指向上

    fill(100, 200, 255);
    // 畫箭頭三角形 (指向圓心 0,0)
    let tipX = -indicatorSize * 0.3;
    let baseX = -indicatorSize * 0.7;
    let side = indicatorSize * 0.2;
    triangle(baseX, -side, baseX, side, tipX, 0);
    pop();
  }
}

function drawUI() {
  // 訊息底盒
  noStroke();
  fill(0, 0, 0, 180);
  rectMode(CORNER);
  rect(10, height - 120, gameAreaWidth - 20, 110, 10);
  stroke(80, 100, 255, 100);
  noFill();
  rect(10, height - 120, gameAreaWidth - 20, 110, 10);

  fill(255);
  noStroke();
  textAlign(LEFT, TOP);
  textSize(18);
  text(`已探索房間: ${roomCount} / ${gridSize * gridSize}`, 30, height - 105);
  textSize(16);
  fill(200, 200, 255);
  text(message, 30, height - 75);
  
  let chanceText = secondChanceAvailable ? "二次機會：就緒" : `二次機會冷卻中：還需 ${cooldownCount} 房`;
  fill(secondChanceAvailable ? color(0, 255, 0) : color(255, 100, 0));
  text(chanceText, 30, height - 45);

  // 投降按鈕
  let sw = 110, sh = 40;
  let sx = gameAreaWidth - sw - 20;
  let sy = height - sh - 20;
  let isSurrenderHover = mouseX > sx && mouseX < sx + sw && mouseY > sy && mouseY < sy + sh;

  push();
  translate(sx + sw/2, sy + sh/2);
  if (isSurrenderHover) {
    scale(1.05);
    drawingContext.shadowBlur = 15;
    drawingContext.shadowColor = 'red';
    fill(180, 0, 0);
  } else {
    fill(120, 0, 0);
  }
  stroke(255, 100, 100, 100);
  rectMode(CENTER);
  rect(0, 0, sw, sh, 10);
  
  fill(255);
  noStroke();
  textAlign(CENTER, CENTER);
  textSize(18);
  text("🏳 撤退", 0, 0);
  pop();
}

function mousePressed() {
  if (gameState === "START") {
    let sizes = [5, 7, 9, 11, 13];
    let startY = height * 0.45;
    let spacing = min(height * 0.1, 75);
    for (let i = 0; i < sizes.length; i++) {
      let bx = width / 2;
      let by = startY + i * spacing;
      let bw = min(gameAreaWidth * 0.4, 220), bh = min(height * 0.07, 50);
      if (mouseX > bx - bw/2 && mouseX < bx + bw/2 && mouseY > by - bh/2 && mouseY < by + bh/2) {
        resetGame(sizes[i]);
      }
    }
    return;
  }

  if (gameState === "GAMEOVER" || gameState === "WIN") {
    gameState = "START";
    return;
  }

  // 如果點擊在畫板區域，不觸發遊戲邏輯
  if (mouseX > gameAreaWidth) {
    // 檢查是否點擊到調色盤 UI
    if (checkPaletteClick()) return;
    
    drawOnCanvas();
    return;
  }

  // 投降按鈕判定
  let sw = 90, sh = 35;
  let sx = gameAreaWidth - sw - 20;
  let sy = height - sh - 20;
  if (mouseX > sx && mouseX < sx + sw && mouseY > sy && mouseY < sy + sh) {
    gameState = "GAMEOVER";
    gameOverReason = "SURRENDER";
    return;
  }

  let cx = gameAreaWidth / 2;
  let cy = height / 2;
  let roomSize = min(gameAreaWidth, height) * 0.7;

  let dx = mouseX - cx;
  let dy = mouseY - cy;

  let nextX = playerPos.x;
  let nextY = playerPos.y;

  // 判斷點擊哪個方位的門
  if (abs(dx) > abs(dy)) {
    if (dx > roomSize / 4) nextX++; // 東
    else if (dx < -roomSize / 4) nextX--; // 西
    else return;
  } else {
    if (dy > roomSize / 4) nextY++; // 南
    else if (dy < -roomSize / 4) nextY--; // 北
    else return;
  }

  movePlayer(nextX, nextY);
}

function checkPaletteClick() {
  let startX = gameAreaWidth + 25;
  let startY = 45;
  let btnSize = 32;

  // 檢查顏色按鈕
  for (let i = 0; i < paletteColors.length; i++) {
    let bx = startX + i * (btnSize + 10);
    let by = startY;
    if (mouseX > bx && mouseX < bx + btnSize && mouseY > by && mouseY < by + btnSize) {
      selectedColorIndex = i;
      brushColor = paletteColors[i];
      isEraser = false;
      return true;
    }
  }

  // 檢查橡皮擦按鈕
  let ex = startX, ey = startY + btnSize + 15, ew = 120, eh = 35;
  if (mouseX > ex && mouseX < ex + ew && mouseY > ey && mouseY < ey + eh) {
    isEraser = true;
    return true;
  }
  return false;
}

function mouseDragged() {
  if (mouseX > gameAreaWidth) {
    drawOnCanvas();
  }
}

function drawOnCanvas() {
  let dw = width - gameAreaWidth; // 畫板寬度
  let cellSize = dw / 20;         // 20x20 格子大小
  let gridStartY = 120;
  let gridEndY = gridStartY + dw;

  if (mouseY < gridStartY) return; // 避開工具列區域

  if (mouseY >= gridStartY && mouseY <= gridEndY) {
    // --- 網格填色模式 ---
    let gx = floor((mouseX - gameAreaWidth) / cellSize);
    let gy = floor((mouseY - gridStartY) / cellSize);
    
    drawingLayer.noStroke();
    if (isEraser) {
      drawingLayer.fill(40); // 使用畫板背景色擦除
    } else {
      drawingLayer.fill(brushColor);
    }
    // 確保不會畫出畫板邊界
    if (gx >= 0 && gx < 20) {
      drawingLayer.rect(gx * cellSize, gridStartY + gy * cellSize, cellSize, cellSize);
    }
  } else {
    // --- 下方自由繪圖模式 ---
    if (isEraser) {
      drawingLayer.stroke(40);
      drawingLayer.strokeWeight(20);
    } else {
      drawingLayer.stroke(brushColor);
      drawingLayer.strokeWeight(2);
    }
    drawingLayer.line(pmouseX - gameAreaWidth, pmouseY, mouseX - gameAreaWidth, mouseY);
  }
}

function movePlayer(nx, ny) {
  // 檢查是否為剛才嘗試過的邊界門（二次機會觸發期間）
  let isAlreadyTriedBoundary = blockedBoundaryDoors.find(d => d.x === nx && d.y === ny);
  if (isAlreadyTriedBoundary) {
    message = "這扇門通往外部，剛才已經試過，無法開啟。";
    return;
  }

  // 檢查是否超出邊界
  if (nx < 0 || nx >= gridSize || ny < 0 || ny >= gridSize) {
    if (secondChanceAvailable) {
      secondChanceAvailable = false;
      cooldownCount = 5;
      blockedBoundaryDoors.push({ x: nx, y: ny }); // 紀錄這扇錯誤的門
      message = "撞到邊界了！幸好有二次機會，請選另一扇門。";
      return; 
    } else {
      gameState = "GAMEOVER";
      gameOverReason = "BOUNDARY";
      return;
    }
  }

  // 檢查是否已去過
  let alreadyVisited = visitedRooms.find(r => r.x === nx && r.y === ny);
  if (alreadyVisited) {
    if (nx === visitedRooms[0].x && ny === visitedRooms[0].y) {
      message = "這是起始房間，門已封死，你無法回頭。";
    } else {
      message = "這扇門通往探索過的房間，已經被鎖上了。";
    }
    return;
  }

  // 成功移動
  playerPos.x = nx;
  playerPos.y = ny;
  visitedRooms.push({ x: nx, y: ny });
  blockedBoundaryDoors = []; // 成功移動後，清空當前房間的邊界紀錄
  roomCount++;
  message = "進入了新的房間。";

  // 檢查是否贏了
  if (visitedRooms.length === gridSize * gridSize) {
    gameState = "WIN";
    return;
  }

  // 冷卻機制
  if (!secondChanceAvailable && cooldownCount > 0) {
    cooldownCount--;
    if (cooldownCount === 0) {
      secondChanceAvailable = true;
    }
  }

  // 檢查是否受困 (四周都走過或超出邊界)
  if (isTrapped(nx, ny)) {
    gameState = "GAMEOVER";
    gameOverReason = "TRAPPED";
    message = "無路可走了...";
  }
}

function isTrapped(x, y) {
  let directions = [
    { dx: 0, dy: -1 }, // 北
    { dx: 1, dy: 0 },  // 東
    { dx: 0, dy: 1 },  // 南
    { dx: -1, dy: 0 }  // 西
  ];

  for (let d of directions) {
    let nx = x + d.dx;
    let ny = y + d.dy;
    // 只要有一個鄰居是「在界內」且「沒去過」，就還沒受困
    let alreadyVisited = visitedRooms.find(r => r.x === nx && r.y === ny);
    if (nx >= 0 && nx < gridSize && ny >= 0 && ny < gridSize && !alreadyVisited) {
      return false;
    }
  }
  return true;
}
