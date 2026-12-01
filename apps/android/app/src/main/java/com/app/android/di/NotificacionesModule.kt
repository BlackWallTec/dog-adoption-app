package com.app.android.di

import com.app.android.data.dataSource.dataSourcesNotificaciones.NotificacionesApiService
import com.app.android.data.repoImp.repoImpNotificaciones.NotificacionesRepositoryImpl
import com.app.android.domain.repoInterface.repoIntNotificaciones.NotificacionesRepositoryInt
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import retrofit2.Retrofit
import javax.inject.Singleton

// Dependencias de Notificaciones aparte, para no chocar con los demás módulos.
// Usa el mismo Retrofit que fabrica el NetworkModule.
@Module
@InstallIn(SingletonComponent::class)
object NotificacionesModule {
    @Provides
    @Singleton
    fun provideNotificacionesApiService(retrofit: Retrofit): NotificacionesApiService =
        retrofit.create(NotificacionesApiService::class.java)

    @Provides
    @Singleton
    fun provideNotificacionesRepository(apiService: NotificacionesApiService): NotificacionesRepositoryInt =
        NotificacionesRepositoryImpl(apiService)
}
