package com.app.android.di

import com.app.android.data.dataSource.dataSourcesPerfiles.DispositivoApiService
import com.app.android.data.repoImp.repoImpPerfiles.DispositivoRepositoryImpl
import com.app.android.domain.repoInterface.repoIntPerfiles.DispositivoRepositoryInt
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import retrofit2.Retrofit
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object DispositivosModule {
    @Provides
    @Singleton
    fun provideDispositivoApiService(retrofit: Retrofit): DispositivoApiService = retrofit.create(DispositivoApiService::class.java)

    @Provides
    @Singleton
    fun provideDispositivoRepository(apiService: DispositivoApiService): DispositivoRepositoryInt = DispositivoRepositoryImpl(apiService)
}
