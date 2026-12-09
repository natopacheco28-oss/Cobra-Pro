package mx.cobrapro.app.data
import androidx.room.*
import kotlinx.coroutines.flow.Flow
@Dao interface CobraDao {
 @Query("SELECT * FROM clients ORDER BY name") fun clients():Flow<List<Client>>
 @Query("SELECT * FROM clients WHERE id=:id") suspend fun client(id:Long):Client?
 @Insert suspend fun insertClient(item:Client):Long
 @Update suspend fun updateClient(item:Client)
 @Query("SELECT * FROM loans ORDER BY startDate DESC") fun loans():Flow<List<Loan>>
 @Insert suspend fun insertLoan(item:Loan):Long
 @Query("SELECT * FROM payments ORDER BY paidAt DESC") fun payments():Flow<List<Payment>>
 @Query("SELECT * FROM payments WHERE loanId=:loanId ORDER BY paidAt DESC") fun paymentsForLoan(loanId:Long):Flow<List<Payment>>
 @Insert suspend fun insertPayment(item:Payment):Long
 @Query("SELECT * FROM collection_routes ORDER BY name") fun routes():Flow<List<CollectionRoute>>
 @Insert suspend fun insertRoute(item:CollectionRoute):Long
 @Update suspend fun updateRoute(item:CollectionRoute)
 @Insert(onConflict=OnConflictStrategy.REPLACE) suspend fun assignClient(item:RouteClient)
 @Query("SELECT * FROM expenses ORDER BY createdAt DESC") fun expenses():Flow<List<Expense>>
 @Insert suspend fun insertExpense(item:Expense):Long
 @Query("SELECT COUNT(*) FROM clients") fun clientCount():Flow<Int>
 @Query("SELECT COALESCE(SUM(total),0) FROM loans WHERE status='ACTIVO'") fun activeLoanTotal():Flow<Double>
 @Query("SELECT COALESCE(SUM(amount),0) FROM payments") fun collectedTotal():Flow<Double>
 @Query("SELECT COALESCE(SUM(amount),0) FROM expenses") fun expenseTotal():Flow<Double>
}
