package com.app.android.di

import com.app.android.data.dataSource.dataSourcesPerfiles.AvisoApiService
import com.app.android.data.repoImp.repoImpPerfiles.AvisoRepositoryImpl
import com.app.android.domain.repoInterface.repoIntPerfiles.AvisoRepositoryInt
import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import retrofit2.Retrofit
import javax.inject.Singleton

@Module
@InstallIn(SingletonComponent::class)
object AvisoModule {
    @Provides
    @Singleton
    fun provideAvisoApiService(retrofit: Retrofit): AvisoApiService = retrofit.create(AvisoApiService::class.java)

    @Provides
    @Singleton
    fun provideAvisoRepository(apiService: AvisoApiService): AvisoRepositoryInt = AvisoRepositoryImpl(apiService)
}
