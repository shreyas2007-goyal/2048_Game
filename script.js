let board = [];

function startGame(){

    board = [
        [0,0,0,0],
        [0,0,0,0],
        [0,0,0,0],
        [0,0,0,0]
    ];

    addNumber();
    addNumber();

    drawBoard();
}

function addNumber(){

    let empty=[];

    for(let r=0;r<4;r++){

        for(let c=0;c<4;c++){

            if(board[r][c]==0){

                empty.push({r,c});

            }

        }

    }

    if(empty.length==0)return;

    let random = empty[Math.floor(Math.random()*empty.length)];

    board[random.r][random.c] = Math.random()<0.9 ? 2 : 4;

}

function drawBoard(){

    let boardDiv=document.getElementById("board");

    boardDiv.innerHTML="";

    for(let r=0;r<4;r++){

        for(let c=0;c<4;c++){

            let tile=document.createElement("div");

            tile.className="tile";

            if(board[r][c]!=0){

                tile.innerText=board[r][c];

                tile.classList.add("tile-"+board[r][c]);

            }

            boardDiv.appendChild(tile);

        }

    }

}

function slide(row){

    row=row.filter(v=>v);

    for(let i=0;i<row.length-1;i++){

        if(row[i]==row[i+1]){

            row[i]*=2;

            row[i+1]=0;

        }

    }

    row=row.filter(v=>v);

    while(row.length<4){

        row.push(0);

    }

    return row;

}

function moveLeft(){

    let changed=false;

    for(let r=0;r<4;r++){

        let old=[...board[r]];

        board[r]=slide(board[r]);

        if(old.toString()!=board[r].toString()){

            changed=true;

        }

    }

    if(changed){

        addNumber();

        drawBoard();

    }

}

function moveRight(){

    let changed=false;

    for(let r=0;r<4;r++){

        let old=[...board[r]];

        board[r].reverse();

        board[r]=slide(board[r]);

        board[r].reverse();

        if(old.toString()!=board[r].toString()){

            changed=true;

        }

    }

    if(changed){

        addNumber();

        drawBoard();

    }

}

function moveUp(){

    let changed=false;

    for(let c=0;c<4;c++){

        let col=[];

        for(let r=0;r<4;r++){

            col.push(board[r][c]);

        }

        let old=[...col];

        col=slide(col);

        for(let r=0;r<4;r++){

            board[r][c]=col[r];

        }

        if(old.toString()!=col.toString()){

            changed=true;

        }

    }

    if(changed){

        addNumber();

        drawBoard();

    }

}

function moveDown(){

    let changed=false;

    for(let c=0;c<4;c++){

        let col=[];

        for(let r=0;r<4;r++){

            col.push(board[r][c]);

        }

        let old=[...col];

        col.reverse();

        col=slide(col);

        col.reverse();

        for(let r=0;r<4;r++){

            board[r][c]=col[r];

        }

        if(old.toString()!=col.toString()){

            changed=true;

        }

    }

    if(changed){

        addNumber();

        drawBoard();

    }

}

document.addEventListener("keydown",(e)=>{

    if(e.key=="ArrowLeft")moveLeft();

    if(e.key=="ArrowRight")moveRight();

    if(e.key=="ArrowUp")moveUp();

    if(e.key=="ArrowDown")moveDown();

});

startGame();