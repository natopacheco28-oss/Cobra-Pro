package mx.cobrapro.app.data
import android.content.Context
import androidx.room.Database
import androidx.room.Room
import androidx.room.RoomDatabase
import androidx.room.migration.Migration
import androidx.sqlite.db.SupportSQLiteDatabase

/** 1 -> 2: amplía el modelo de Cliente con fotos, dirección detallada y coordenadas renombradas. */
private val MIGRATION_1_2 = object : Migration(1, 2) {
    override fun migrate(db: SupportSQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE clients_new (
                id INTEGER PRIMARY KEY NOT NULL,
                name TEXT NOT NULL,
                phone TEXT NOT NULL,
                direccionTexto TEXT NOT NULL,
                notes TEXT NOT NULL,
                latitud REAL,
                longitud REAL,
                fotoClienteUri TEXT,
                fotoCasaUri TEXT,
                createdAt INTEGER NOT NULL,
                blocked INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            INSERT INTO clients_new (id, name, phone, direccionTexto, notes, latitud, longitud,
                                     fotoClienteUri, fotoCasaUri, createdAt, blocked)
            SELECT id, name, phone, address, notes, latitude, longitude, NULL, NULL, createdAt, blocked
            FROM clients
            """.trimIndent()
        )
        db.execSQL("DROP TABLE clients")
        db.execSQL("ALTER TABLE clients_new RENAME TO clients")
    }
}

@Database(entities=[Client::class,Loan::class,Payment::class,CollectionRoute::class,RouteClient::class,Expense::class],version=2,exportSchema=false)
abstract class CobraDatabase:RoomDatabase(){ abstract fun dao():CobraDao
 companion object { @Volatile private var INSTANCE:CobraDatabase?=null; fun get(context:Context):CobraDatabase=INSTANCE?: synchronized(this){ INSTANCE?:Room.databaseBuilder(context.applicationContext,CobraDatabase::class.java,"cobra_pro.db").addMigrations(MIGRATION_1_2).build().also{INSTANCE=it} } }
}
