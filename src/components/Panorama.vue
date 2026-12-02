<template>
  <div>
    <div class="marzipano" ref="marzipano" />
  </div>
</template>

<script lang="ts">
import { defineComponent, markRaw } from 'vue'
import type { PropType, Raw } from 'vue'
import type { Panorama } from '../types'
import * as Marzipano from 'marzipano'

export default defineComponent({
  name: 'Panorama',
  emits: ['ready', 'error'],
  props: {
    image: Object as PropType<Panorama>
  },
  data (): { viewer?: Raw<Marzipano.Viewer>; scene?: Raw<Marzipano.Scene>; loadTimer?: number } {
    return { viewer: undefined, scene: undefined, loadTimer: undefined }
  },
  beforeUnmount () {
    window.clearTimeout(this.loadTimer)
    this.viewer?.destroy()
  },
  watch: {
    image (image?: Panorama) {
      window.clearTimeout(this.loadTimer)
      if (this.scene) {
        this.viewer?.destroyScene(this.scene)
        this.scene = undefined
      }
      if (!image) return
      try {
        this.createScene(image)
      } catch {
        this.$emit('error')
      }
    }
  },
  methods: {
    createScene (image: Panorama) {
      if (!this.viewer) {
        this.viewer = markRaw(new Marzipano.Viewer(this.$refs.marzipano as HTMLElement, {
          stage: { preserveDrawingBuffer: true, width: 960 }
        }))
      }
      const source = Marzipano.ImageUrlSource.fromString(image.cubic_img_pattern, {
        cubeMapPreviewUrl: image._links.cubic_img_preview.href
      })

      const initialView = {
        yaw: Math.random() * 360,
        fov: 90 * Math.PI / 180,
        pitch: 0,
      }

      const viewLimiter = Marzipano.RectilinearView.limit.traditional(12 * 1024, Math.PI / 2)
      const view = new Marzipano.RectilinearView(initialView, viewLimiter)

      const levelPropertiesList = [
        {
          tileSize: 256,
          size: 256,
          fallbackOnly: true
        },
        {
          tileSize: 512,
          size: 512
        },
        {
          tileSize: 512,
          size: 1024
        },
        {
          tileSize: 512,
          size: 2048
        }
      ]

      const scene = this.viewer.createScene({
        source,
        geometry: new Marzipano.CubeGeometry(levelPropertiesList),
        view,
        pinFirstLevel: true
      })

      this.scene = markRaw(scene)
      // Marzipano retries failed tiles internally. Wait for a usable image before
      // enabling the round, even when the metadata request succeeded.
      this.loadTimer = window.setTimeout(() => this.$emit('error'), 15000)
      const store = scene.layer().textureStore()
      const onLoad = () => {
        store.removeEventListener('textureLoad', onLoad)
        window.clearTimeout(this.loadTimer)
        this.$emit('ready')
      }
      store.addEventListener('textureLoad', onLoad)
      scene.switchTo({
        transitionDuration: 500
      })
    }
  }
})
</script>

<style scoped>
.marzipano {
  width: 100%;
  height: 100%;
}
</style>
