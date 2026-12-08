package mx.cobrapro.app
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.*
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.*
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import kotlinx.coroutines.launch
import mx.cobrapro.app.data.*
import mx.cobrapro.app.ui.theme.AppTheme
import java.text.NumberFormat
import java.util.Locale

class MainActivity:ComponentActivity(){
 private val dao by lazy { (application as CobraApp).database.dao() }
 override fun onCreate(savedInstanceState:Bundle?){super.onCreate(savedInstanceState); setContent { AppTheme { CobraHome(dao) } } }
}
private enum class Tab(val label:String){Inicio("Inicio"),Clientes("Clientes"),Creditos("Créditos"),Cobros("Cobros"),Rutas("Rutas"),Mas("Más")}
@OptIn(ExperimentalMaterial3Api::class)
@Composable private fun CobraHome(dao:CobraDao){
 var tab by remember { mutableStateOf(Tab.Inicio) }; var showAdd by remember { mutableStateOf(false) }; val scope = rememberCoroutineScope()
 val clients by dao.clients().collectAsStateWithLifecycle(emptyList()); val loans by dao.loans().collectAsStateWithLifecycle(emptyList()); val payments by dao.payments().collectAsStateWithLifecycle(emptyList()); val routes by dao.routes().collectAsStateWithLifecycle(emptyList())
 Scaffold(containerColor=MaterialTheme.colorScheme.background,topBar={CenterAlignedTopAppBar(title={Text("Cobra Pro",fontWeight=FontWeight.Bold)},navigationIcon={Box(Modifier.padding(start=16.dp).size(36.dp).background(MaterialTheme.colorScheme.primary,CircleShape),contentAlignment=Alignment.Center){Text("C",color=MaterialTheme.colorScheme.onPrimary,fontWeight=FontWeight.Bold)}},actions={IconButton(onClick={tab=Tab.Mas}){Icon(Icons.Default.Settings,"Configuración")}})},bottomBar={NavigationBar(containerColor=MaterialTheme.colorScheme.surface){listOf(Tab.Inicio,Tab.Clientes,Tab.Creditos,Tab.Cobros,Tab.Rutas,Tab.Mas).forEach { t -> NavigationBarItem(selected=tab==t,onClick={tab=t},icon={Icon(when(t){Tab.Inicio->Icons.Default.Dashboard;Tab.Clientes->Icons.Default.People;Tab.Creditos->Icons.Default.AccountBalance;Tab.Cobros->Icons.Default.Payments;Tab.Rutas->Icons.Default.Route;Tab.Mas->Icons.Default.MoreHoriz},null)},label={Text(t.label)}) } }},floatingActionButton={if(tab==Tab.Clientes||tab==Tab.Creditos||tab==Tab.Cobros||tab==Tab.Rutas) FloatingActionButton(onClick={showAdd=true},containerColor=MaterialTheme.colorScheme.primary){Icon(Icons.Default.Add,"Agregar",tint=MaterialTheme.colorScheme.onPrimary)}}){ pad ->
 Column(Modifier.padding(pad).fillMaxSize().padding(horizontal=16.dp)) {
  Spacer(Modifier.height(12.dp))
  when(tab){
   Tab.Inicio -> Dashboard(clients.size,loans,payments,routes.size)
   Tab.Clientes -> ClientsPage(clients)
   Tab.Creditos -> LoansPage(loans,clients)
   Tab.Cobros -> PaymentsPage(payments,clients)
   Tab.Rutas -> RoutesPage(routes)
   Tab.Mas -> MorePage()
  }
 }
 }
 if(showAdd) when(tab){
  Tab.Clientes->ClientDialog(onDismiss={showAdd=false},onSave={name,phone,address-> scope.launch { dao.insertClient(Client(name=name,phone=phone,address=address)) }; showAdd=false; })
  Tab.Creditos->LoanDialog(clients,onDismiss={showAdd=false},onSave={loan->scope.launch { dao.insertLoan(loan) };showAdd=false})
  Tab.Cobros->PaymentDialog(loans,clients,onDismiss={showAdd=false},onSave={loanId,amountValue->scope.launch { val selected=loans.firstOrNull{it.id==loanId}; if(selected!=null) dao.insertPayment(Payment(loanId=loanId,clientId=selected.clientId,amount=amountValue)) };showAdd=false})
  Tab.Rutas->RouteDialog(onDismiss={showAdd=false},onSave={name,collector->scope.launch { dao.insertRoute(CollectionRoute(name=name,collector=collector)) };showAdd=false})
  else->showAdd=false
 }
}
@Composable private fun Dashboard(clientCount:Int,loans:List<Loan>,payments:List<Payment>,routeCount:Int){
 Text("Resumen general",style=MaterialTheme.typography.headlineMedium); Text("Tu operación, de un vistazo",color=MaterialTheme.colorScheme.onSurfaceVariant)
 Spacer(Modifier.height(16.dp)); val fmt=remember{NumberFormat.getCurrencyInstance(Locale("es","MX"))}
 Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){MetricCard("Clientes",clientCount.toString(),Icons.Default.People,Modifier.weight(1f));MetricCard("Créditos activos",loans.count{it.status=="ACTIVO"}.toString(),Icons.Default.AccountBalance,Modifier.weight(1f))}
 Spacer(Modifier.height(10.dp)); Row(horizontalArrangement=Arrangement.spacedBy(10.dp)){MetricCard("Colocado",fmt.format(loans.filter{it.status=="ACTIVO"}.sumOf{it.total}),Icons.Default.TrendingUp,Modifier.weight(1f));MetricCard("Rutas",routeCount.toString(),Icons.Default.Route,Modifier.weight(1f))}
 Spacer(Modifier.height(18.dp)); SectionTitle("Actividad reciente"); if(payments.isEmpty()) EmptyState("Aún no hay cobros registrados","Los pagos que registres aparecerán aquí") else payments.take(5).forEach{SimpleRow("Abono registrado",fmt.format(it.amount),"Cliente #${it.clientId}",Icons.Default.Payments)}
}
@Composable private fun MetricCard(title:String,value:String,icon: androidx.compose.ui.graphics.vector.ImageVector,modifier:Modifier=Modifier){Card(modifier,colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.surface)){Column(Modifier.padding(16.dp)){Icon(icon,null,tint=MaterialTheme.colorScheme.primary);Spacer(Modifier.height(12.dp));Text(value,style=MaterialTheme.typography.headlineSmall,fontWeight=FontWeight.Bold);Text(title,color=MaterialTheme.colorScheme.onSurfaceVariant,style=MaterialTheme.typography.bodySmall)}}}
@Composable private fun SectionTitle(s:String){Text(s,style=MaterialTheme.typography.titleLarge,fontWeight=FontWeight.SemiBold);Spacer(Modifier.height(8.dp))}
@Composable private fun ClientsPage(items:List<Client>){Text("Clientes",style=MaterialTheme.typography.headlineMedium);Text("Directorio y expedientes",color=MaterialTheme.colorScheme.onSurfaceVariant);Spacer(Modifier.height(12.dp));if(items.isEmpty())EmptyState("Todavía no tienes clientes","Pulsa + para registrar el primero") else LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)){items(items){c->SimpleRow(c.name,c.phone,c.address,Icons.Default.Person)}}}
@Composable private fun LoansPage(items:List<Loan>,clients:List<Client>){Text("Préstamos y créditos",style=MaterialTheme.typography.headlineMedium);Text("Control de capital, intereses y plazos",color=MaterialTheme.colorScheme.onSurfaceVariant);Spacer(Modifier.height(12.dp));if(items.isEmpty())EmptyState("No hay créditos registrados","Crea un crédito para comenzar") else LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)){items(items){l->val name=clients.firstOrNull{it.id==l.clientId}?.name?:"Cliente #${l.clientId}";SimpleRow(name,NumberFormat.getCurrencyInstance(Locale("es","MX")).format(l.total),"${l.installments} pagos · ${l.frequency} · ${l.status}",Icons.Default.AccountBalance)}}}
@Composable private fun PaymentsPage(items:List<Payment>,clients:List<Client>){Text("Cobranza",style=MaterialTheme.typography.headlineMedium);Text("Abonos, pagos y liquidaciones",color=MaterialTheme.colorScheme.onSurfaceVariant);Spacer(Modifier.height(12.dp));if(items.isEmpty())EmptyState("Sin movimientos de cobro","Registra un pago para ver el historial") else LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)){items(items){p->SimpleRow(clients.firstOrNull{it.id==p.clientId}?.name?:"Cliente #${p.clientId}",NumberFormat.getCurrencyInstance(Locale("es","MX")).format(p.amount),p.method,Icons.Default.Payments)}}}
@Composable private fun RoutesPage(items:List<CollectionRoute>){Text("Rutas de cobranza",style=MaterialTheme.typography.headlineMedium);Text("Organiza cobradores y recorridos",color=MaterialTheme.colorScheme.onSurfaceVariant);Spacer(Modifier.height(12.dp));if(items.isEmpty())EmptyState("No hay rutas creadas","Agrega una ruta para organizar tus visitas") else LazyColumn(verticalArrangement=Arrangement.spacedBy(8.dp)){items(items){r->SimpleRow(r.name,r.collector,if(r.active)"Activa" else "Inactiva",Icons.Default.Route)}}}
@Composable private fun MorePage(){SectionTitle("Herramientas y administración");listOf("Reportes y estadísticas","Gastos operativos","Importar / exportar Excel","Usuarios y permisos","Respaldo de información","Configuración del negocio","Ayuda y acerca de Cobra Pro").forEach{SimpleRow(it,"Abrir módulo","Disponible para configuración",Icons.Default.ChevronRight)}}
@Composable private fun SimpleRow(title:String,subtitle:String,detail:String,icon:androidx.compose.ui.graphics.vector.ImageVector){Card(colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.surface)){Row(Modifier.fillMaxWidth().padding(14.dp),verticalAlignment=Alignment.CenterVertically){Icon(icon,null,tint=MaterialTheme.colorScheme.primary);Spacer(Modifier.width(12.dp));Column(Modifier.weight(1f)){Text(title,fontWeight=FontWeight.SemiBold);Text(subtitle,color=MaterialTheme.colorScheme.onSurfaceVariant,style=MaterialTheme.typography.bodySmall);if(detail.isNotBlank())Text(detail,color=MaterialTheme.colorScheme.onSurfaceVariant,style=MaterialTheme.typography.bodySmall)}}}}
@Composable private fun EmptyState(title:String,subtitle:String){Card(colors=CardDefaults.cardColors(containerColor=MaterialTheme.colorScheme.surface)){Column(Modifier.fillMaxWidth().padding(24.dp),horizontalAlignment=Alignment.CenterHorizontally){Icon(Icons.Default.Inbox,null,tint=MaterialTheme.colorScheme.primary,modifier=Modifier.size(36.dp));Spacer(Modifier.height(8.dp));Text(title,fontWeight=FontWeight.SemiBold);Text(subtitle,color=MaterialTheme.colorScheme.onSurfaceVariant)}}}
@Composable private fun ClientDialog(onDismiss:()->Unit,onSave:(String,String,String)->Unit){var name by remember{mutableStateOf("")};var phone by remember{mutableStateOf("")};var address by remember{mutableStateOf("")};AlertDialog(onDismissRequest=onDismiss,title={Text("Nuevo cliente")},text={Column(verticalArrangement=Arrangement.spacedBy(8.dp)){OutlinedTextField(name,{name=it},label={Text("Nombre completo")});OutlinedTextField(phone,{phone=it},label={Text("Teléfono")});OutlinedTextField(address,{address=it},label={Text("Dirección")})}},confirmButton={TextButton(onClick={if(name.isNotBlank())onSave(name,phone,address)}){Text("Guardar")}},dismissButton={TextButton(onClick=onDismiss){Text("Cancelar")}})}
@Composable private fun LoanDialog(clients:List<Client>,onDismiss:()->Unit,onSave:(Loan)->Unit){var amount by remember{mutableStateOf("")};var interest by remember{mutableStateOf("0")};var count by remember{mutableStateOf("1")};var client by remember{mutableLongStateOf(clients.firstOrNull()?.id?:0)};AlertDialog(onDismissRequest=onDismiss,title={Text("Nuevo crédito")},text={Column(verticalArrangement=Arrangement.spacedBy(8.dp)){if(clients.isEmpty())Text("Primero registra un cliente") else {Text("Cliente");clients.forEach{c->Row(verticalAlignment=Alignment.CenterVertically){RadioButton(client==c.id,{client=c.id});Text(c.name)}}};OutlinedTextField(amount,{amount=it},label={Text("Capital (MXN)")});OutlinedTextField(interest,{interest=it},label={Text("Interés (%)")});OutlinedTextField(count,{count=it},label={Text("Número de pagos")})}},confirmButton={TextButton(onClick={val a=amount.toDoubleOrNull();val i=interest.toDoubleOrNull();val n=count.toIntOrNull();if(a!=null&&a>0&&i!=null&&n!=null&&n>0&&client>0)onSave(Loan(clientId=client,principal=a,interestPercent=i,total=a*(1+i/100),installments=n,frequency="SEMANAL"))}){Text("Guardar")}},dismissButton={TextButton(onClick=onDismiss){Text("Cancelar")}})}
@Composable private fun PaymentDialog(loans:List<Loan>,clients:List<Client>,onDismiss:()->Unit,onSave:(Long,Double)->Unit){var amount by remember{mutableStateOf("")};var loan by remember{mutableLongStateOf(loans.firstOrNull()?.id?:0)};AlertDialog(onDismissRequest=onDismiss,title={Text("Registrar abono")},text={Column(verticalArrangement=Arrangement.spacedBy(8.dp)){if(loans.isEmpty())Text("No hay créditos para cobrar") else loans.forEach{l->Row(verticalAlignment=Alignment.CenterVertically){RadioButton(loan==l.id,{loan=l.id});Text("Crédito #${l.id} · Cliente #${l.clientId}")}};OutlinedTextField(amount,{amount=it},label={Text("Importe (MXN)")})}},confirmButton={TextButton(onClick={amount.toDoubleOrNull()?.takeIf{it>0}?.let{if(loan>0)onSave(loan,it)}}){Text("Guardar")}},dismissButton={TextButton(onClick=onDismiss){Text("Cancelar")}})}
@Composable private fun RouteDialog(onDismiss:()->Unit,onSave:(String,String)->Unit){var name by remember{mutableStateOf("")};var collector by remember{mutableStateOf("")};AlertDialog(onDismissRequest=onDismiss,title={Text("Nueva ruta")},text={Column(verticalArrangement=Arrangement.spacedBy(8.dp)){OutlinedTextField(name,{name=it},label={Text("Nombre de ruta")});OutlinedTextField(collector,{collector=it},label={Text("Cobrador")})}},confirmButton={TextButton(onClick={if(name.isNotBlank())onSave(name,collector)}){Text("Guardar")}},dismissButton={TextButton(onClick=onDismiss){Text("Cancelar")}})}
