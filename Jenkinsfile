// Pipeline CI/CD DompetKu (K03) - dipicu GitHub webhook
pipeline {
  agent any

  options {
    disableConcurrentBuilds()
    buildDiscarder(logRotator(numToKeepStr: '20', artifactNumToKeepStr: '10'))
    timeout(time: 30, unit: 'MINUTES')
  }

  environment {
    IMAGE = 'mutiaraadzika/dompetku'
    TAG   = "${env.BUILD_NUMBER}"
  }

  stages {

    stage('Checkout') {
      steps { checkout scm }
    }

    // Quality gate: test jalan di dalam container (stage "test" di Dockerfile).
    // Kalau 1 test gagal, build berhenti di sini dan aplikasi lama tetap jalan.
    stage('Test') {
      steps { sh 'docker build --target test -t $IMAGE:test .' }
    }

    stage('Build Image') {
      steps { sh 'docker build -t $IMAGE:$TAG -t $IMAGE:latest .' }
    }

    stage('Push Image') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'dockerhub-credentials',
            usernameVariable: 'DH_USER', passwordVariable: 'DH_PASS')]) {
          sh 'echo "$DH_PASS" | docker login -u "$DH_USER" --password-stdin'
          sh 'docker push $IMAGE:$TAG'
          sh 'docker push $IMAGE:latest'
        }
      }
    }

    // .env asli diambil dari Jenkins Credentials (Secret file), dihapus di post { cleanup }.
    stage('Prepare Env') {
      steps {
        withCredentials([file(credentialsId: 'dompetku-env', variable: 'ENV_FILE')]) {
          sh 'cp "$ENV_FILE" .env && chmod 600 .env'
        }
      }
    }

    // Tantangan K03 (1): backup DB SEBELUM deploy, hasilnya diarsipkan sebagai artifact.
    stage('Backup DB') {
      steps {
        sh '''
          rm -rf backup
          mkdir -p backup
          if [ -n "$(docker compose ps -q db)" ]; then
            docker compose exec -T db sh -c 'mysqldump --single-transaction --routines -uroot -p"$MYSQL_ROOT_PASSWORD" "$MYSQL_DATABASE"' > backup/dompetku-$BUILD_NUMBER.sql
            test -s backup/dompetku-$BUILD_NUMBER.sql
            echo "Backup DB selesai: backup/dompetku-$BUILD_NUMBER.sql"
          else
            echo "DB belum jalan (deploy pertama), backup dilewati"
          fi
        '''
        archiveArtifacts artifacts: 'backup/*.sql', allowEmptyArchive: true, fingerprint: true
      }
    }

    // Tantangan K03 (2): migrasi sebagai langkah tersendiri, bukan di entrypoint.
    stage('Migrate') {
      steps {
        sh '''
          docker compose pull app
          docker compose up -d --wait db
          docker compose run --rm -T app npm run migrate
        '''
      }
    }

    stage('Deploy') {
      steps { sh 'docker compose up -d --remove-orphans' }
    }

    // Gagal (exit 1) kalau /health tidak merespons sukses atau body-nya bukan status ok.
    stage('Smoke Test') {
      steps {
        sh '''
          LAST_RESP=""
          for i in $(seq 1 12); do
            if RESP=$(docker compose exec -T app wget -qO- http://127.0.0.1:8000/health 2>&1); then
              LAST_RESP="$RESP"
              if echo "$RESP" | grep -qE '"status"[[:space:]]*:[[:space:]]*"ok"'; then
                echo "Health check OK: $RESP"
                exit 0
              fi
              echo "Percobaan $i/12: /health belum ok -> $RESP"
            else
              LAST_RESP="$RESP"
              echo "Percobaan $i/12: aplikasi belum siap -> $RESP"
            fi
            sleep 5
          done
          echo "Smoke test GAGAL: /health tidak sehat. Respons terakhir: $LAST_RESP"
          exit 1
        '''
      }
    }
  }

  post {
    success {
      echo "Pipeline SUKSES: DompetKu ter-deploy (image ${env.IMAGE}:${env.TAG})"
    }
    failure {
      echo 'Pipeline GAGAL: cek stage yang merah'
      sh 'if [ -f .env ]; then docker compose logs --tail=50 app || true; fi'
    }
    // cleanup selalu jalan paling akhir, setelah success/failure
    cleanup {
      sh 'rm -f .env; docker logout || true; docker image prune -f || true'
    }
  }
}
