package mx.cobrapro.app
import android.app.Application
import mx.cobrapro.app.data.CobraDatabase
class CobraApp:Application(){ val database by lazy { CobraDatabase.get(this) } }
