// One tiny shared texture, drawn as batched quads. The previous trail rebuilt
// three stroked Graphics paths for every historical point on every frame.
export class CargoTrails {
    constructor(scene){
        this.scene=scene;this.sprites=[];this.used=0;this.previous=0;
        const key=this.key='cargo-exhaust-glow';
        if(!scene.textures.exists(key)){
            const texture=scene.textures.createCanvas(key,16,16),ctx=texture.context;
            const glow=ctx.createLinearGradient(0,0,0,16);
            for(const [at,color] of [[0,'#ff651700'],[.25,'#ff651730'],[.42,'#ff8a24b0'],[.5,'#ffd28b'],[.58,'#ff8a24b0'],[.75,'#ff651730'],[1,'#ff651700']])glow.addColorStop(at,color);
            ctx.fillStyle=glow;ctx.fillRect(0,0,16,16);texture.refresh();
        }
    }
    beginFrame(){this.used=0;}
    segment(x1,y1,x2,y2,alpha,zoom){
        if(alpha<=0||this.used>=600)return;
        const length=Math.hypot(x2-x1,y2-y1);if(length<.1)return;
        const sprite=this.sprites[this.used]??(this.sprites[this.used]=this.scene.add.image(0,0,this.key).setDepth(8));
        this.used++;
        sprite.setVisible(true).setPosition((x1+x2)/2,(y1+y2)/2).setRotation(Math.atan2(y2-y1,x2-x1))
            .setDisplaySize(length+1/zoom,14/zoom).setAlpha(alpha);
    }
    endFrame(){for(let i=this.used;i<this.previous;i++)this.sprites[i].setVisible(false);this.previous=this.used;}
    clear(){for(const sprite of this.sprites)sprite.setVisible(false);this.used=this.previous=0;}
    destroy(){for(const sprite of this.sprites)sprite.destroy();this.sprites.length=0;}
}
