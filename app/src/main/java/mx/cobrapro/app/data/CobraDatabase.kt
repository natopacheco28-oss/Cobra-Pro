package mx.cobrapro.app.data
import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
@Database(entities=[Client::class,Loan::class,Payment::class,CollectionRoute::class,RouteClient::class,Expense::class],version=1,exportSchema=false)
abstract class CobraDatabase:RoomDatabase(){ abstract fun dao():CobraDao
 companion object { @Volatile private var INSTANCE:CobraDatabase?=null; fun get(context:Context):CobraDatabase=INSTANCE?: synchronized(this){ INSTANCE?:Room.databaseBuilder(context.applicationContext,CobraDatabase::class.java,"cobra_pro.db").build().also{INSTANCE=it} } }
}
