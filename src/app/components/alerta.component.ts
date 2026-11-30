import {AfterViewInit,OnDestroy,Component,ElementRef,EventEmitter,Input,Output,ViewChild} from '@angular/core';
@Component({selector:'app-alerta',standalone:true,template:`<dialog #dialog class="mc-alert" (cancel)="cerrar($event)" aria-labelledby="alert-title" aria-describedby="alert-message"><div class="mc-alert-icon" [class.ok]="tipo==='exito'">{{tipo==='exito'?'✓':'!'}}</div><h2 id="alert-title">{{tipo==='exito'?'Operación completada':tipo==='info'?'Información':tipo==='confirmar'?'Confirma la operación':'Revisa los datos'}}</h2><p id="alert-message">{{mensaje}}</p>@if(tipo==='confirmar'){<button type="button" class="btn secondary" autofocus (click)="cerrar()">Cancelar</button><button type="button" class="btn primary" (click)="confirmar()">Confirmar</button>}@else{<button type="button" class="btn primary" autofocus (click)="cerrar()">Entendido</button>}</dialog>`,styles:[`
.mc-alert{position:fixed;width:min(90vw,440px);border:1px solid #a88a60;border-radius:24px;background:#201e29;color:#faf4e9;padding:clamp(18px,5vw,32px);max-height:85dvh;overflow:auto;box-sizing:border-box;text-align:center;box-shadow:0 20px 80px #0009}
.mc-alert::backdrop{background:#08080dbb;backdrop-filter:blur(5px)}
.mc-alert-icon{margin:0 auto 14px;border-radius:50%;background:#753747;color:#fff;width:56px;height:56px;display:grid;place-items:center;font-size:30px;font-weight:bold}
.mc-alert-icon.ok{background:#306950}.mc-alert h2{font-size:30px;margin:0 0 12px}.mc-alert p{font-size:16px;color:#faf4e9;line-height:1.6;margin-bottom:24px}.mc-alert button{width:100%;margin-top:8px}`]})
export class AlertaComponent implements AfterViewInit,OnDestroy{
 @Input({required:true}) mensaje='';@Input() tipo:'error'|'exito'|'info'|'confirmar'='error';@Output() cerrado=new EventEmitter<void>();@Output() confirmado=new EventEmitter<void>();@ViewChild('dialog') dialog!:ElementRef<HTMLDialogElement>;
 ngAfterViewInit(){if(!this.dialog.nativeElement.open)this.dialog.nativeElement.showModal();}
 ngOnDestroy(){if(this.dialog?.nativeElement.open)this.dialog.nativeElement.close();}
 confirmar(){this.dialog.nativeElement.close();this.confirmado.emit();}
 cerrar(e?:Event){e?.preventDefault();this.dialog.nativeElement.close();this.cerrado.emit();}
}