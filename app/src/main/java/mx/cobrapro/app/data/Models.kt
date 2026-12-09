package mx.cobrapro.app.data
import androidx.room.Entity
import androidx.room.PrimaryKey
@Entity(tableName="clients") data class Client(@PrimaryKey(autoGenerate=true) val id:Long=0,val name:String,val phone:String="",val direccionTexto:String="",val notes:String="",val latitud:Double?=null,val longitud:Double?=null,val fotoClienteUri:String?=null,val fotoCasaUri:String?=null,val createdAt:Long=System.currentTimeMillis(),val blocked:Boolean=false)
@Entity(tableName="loans") data class Loan(@PrimaryKey(autoGenerate=true) val id:Long=0,val clientId:Long,val principal:Double,val interestPercent:Double,val total:Double,val installments:Int,val frequency:String,val startDate:Long=System.currentTimeMillis(),val status:String="ACTIVO",val notes:String="")
@Entity(tableName="payments") data class Payment(@PrimaryKey(autoGenerate=true) val id:Long=0,val loanId:Long,val clientId:Long,val amount:Double,val method:String="EFECTIVO",val note:String="",val paidAt:Long=System.currentTimeMillis())
@Entity(tableName="collection_routes") data class CollectionRoute(@PrimaryKey(autoGenerate=true) val id:Long=0,val name:String,val collector:String="",val notes:String="",val active:Boolean=true)
@Entity(tableName="route_clients",primaryKeys=["routeId","clientId"]) data class RouteClient(val routeId:Long,val clientId:Long,val position:Int=0,val visited:Boolean=false)
@Entity(tableName="expenses") data class Expense(@PrimaryKey(autoGenerate=true) val id:Long=0,val title:String,val amount:Double,val category:String="GENERAL",val createdAt:Long=System.currentTimeMillis())
